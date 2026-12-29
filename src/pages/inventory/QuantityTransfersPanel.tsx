import { useEffect, useRef, useState } from 'react';
import {
  QuantityTransferService,
  type QuantityTransfer,
  type QuantityTransferCreate,
} from '../../services/inventory/inventoryUnitTransferService';
import { getStockLocations } from '../../services/creations/stockLocationService';
import { getProducts } from '../../services/creations/productService';
import { getResponseList } from '../../utils/apiResponse';
import { apiErrorMessage } from '../../utils/apiError';
import { formatDisplayDate } from '../../utils/localDate';
import { createCheckoutStore, isUncertainOutcome } from '../../components/payment/checkoutIdempotency';
// @ts-expect-error UOM v3 unit picker is authored in JavaScript; its props are typed at each call site.
import UnitQuantityPicker, { formatQty } from '../../components/inventory/UnitQuantityPicker';

type Loc = { id: number; name: string };
type Prod = { id: number; name: string; tracking_mode?: string; requires_batch?: boolean; item_type?: string };
// UOM v3 S7: unit_id null = base unit; base_qty / base_unit_id come from the server preview (display and checks).
type Row = {
  product_id: number | ''; qty: string; available?: number;
  unit_id?: number | null; package_content_qty?: string; base_qty?: string | null; base_unit_id?: number | null;
};
const emptyRow = (): Row => ({ product_id: '', qty: '', unit_id: null, package_content_qty: '', base_qty: null });
type DispatchBody = Omit<QuantityTransferCreate, 'idempotency_key'>;

// The company's dispatch day; older transfers fall back to the day they were saved. Both read DD-MM-YYYY.
const transferDay = (t: QuantityTransfer) => formatDisplayDate(t.transfer_date || t.created_at) || '-';

const badge = (s: string) =>
  s === 'completed' ? 'bg-green-100 text-green-800' : s === 'cancelled' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800';

export default function QuantityTransfersPanel() {
  const [transfers, setTransfers] = useState<QuantityTransfer[]>([]);
  const [locations, setLocations] = useState<Loc[]>([]);
  const [products, setProducts] = useState<Prod[]>([]);
  const [creating, setCreating] = useState(false);
  const [source, setSource] = useState<number | ''>('');
  const [dest, setDest] = useState<number | ''>('');
  const [rows, setRows] = useState<Row[]>([emptyRow()]);
  const [notes, setNotes] = useState('');
  const [detail, setDetail] = useState<QuantityTransfer | null>(null);
  const [actionQty, setActionQty] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const lockRef = useRef(false);                       // `busy` state is async: guard double clicks synchronously
  const storeRef = useRef(createCheckoutStore<DispatchBody>());   // frozen key + request after an unknown outcome
  const locName = (id: number) => locations.find((l) => l.id === id)?.name ?? `#${id}`;

  const load = async () => {
    try { setTransfers(await QuantityTransferService.list()); } catch (e) { setMsg(apiErrorMessage(e, 'Failed to load transfers')); }
  };
  useEffect(() => {
    load();
    getStockLocations().then((r) => setLocations(getResponseList(r) as Loc[])).catch(() => undefined);
    getProducts().then((r) => setProducts((getResponseList(r) as Prod[]).filter(
      (p) => p.item_type !== 'service' && (p.tracking_mode ?? 'quantity') === 'quantity' && !p.requires_batch))).catch(() => undefined);
  }, []);

  const sourceRef = useRef<number | ''>('');            // latest source: drop availability replies for an older one
  // "Available" is per source location: re-read it for every chosen product when the source changes,
  // otherwise the figure shown belongs to the previously selected location.
  const changeSource = (id: number | '') => {
    setSource(id); sourceRef.current = id;
    setRows((cur) => cur.map((r) => ({ ...r, available: undefined })));
    if (id === '') return;
    rows.forEach((r, i) => {
      if (r.product_id === '') return;
      QuantityTransferService.available(id, r.product_id)
        .then((available) => { if (sourceRef.current === id) setRows((cur) => cur.map((x, k) => (k === i && x.product_id === r.product_id ? { ...x, available } : x))); })
        .catch(() => undefined);
    });
  };

  const setRow = async (i: number, patch: Partial<Row>) => {
    const next = rows.map((r, k) => (k === i
      ? { ...r, ...('product_id' in patch ? { unit_id: null, package_content_qty: '', base_qty: null } : {}), ...patch }
      : r));
    setRows(next);
    const r = next[i];
    if (source !== '' && r.product_id !== '' && ('product_id' in patch)) {
      const forSource = source; const forProduct = r.product_id;
      try {
        const available = await QuantityTransferService.available(forSource, forProduct);
        if (sourceRef.current === forSource) setRows((cur) => cur.map((x, k) => (k === i && x.product_id === forProduct ? { ...x, available } : x)));
      } catch { /* shown on submit */ }
    }
  };

  const submit = async () => {
    if (lockRef.current) return;
    const chosen = rows.filter((r) => r.product_id !== '' && Number(r.qty) > 0);
    const nonBase = (r: Row) => Boolean(r.unit_id) && r.base_unit_id !== undefined && r.unit_id !== r.base_unit_id;
    const items = chosen
      .map((r) => ({
        product_id: r.product_id as number, qty: Number(r.qty),
        ...(nonBase(r) ? { unit_id: r.unit_id as number } : {}),
        ...(nonBase(r) && r.package_content_qty ? { package_content_qty: Number(r.package_content_qty) } : {}),
      })).sort((a, b) => a.product_id - b.product_id);
    if (source === '' || dest === '' || source === dest) { setMsg('Choose two different locations'); return; }
    if (items.length === 0 || new Set(items.map((i) => i.product_id)).size !== items.length) { setMsg('Add each product once with a quantity'); return; }
    if (chosen.some((r) => !r.base_qty)) { setMsg('Fix the unit or quantity shown in red before dispatching'); return; }
    const short = chosen.find((r) => r.available !== undefined && Number(r.base_qty) > r.available);
    if (short) {
      const name = products.find((p) => p.id === short.product_id)?.name || 'this product';
      setMsg(`${name}: only ${short.available} base units are available at the source location (${short.base_qty} asked)`);
      return;
    }
    lockRef.current = true; setBusy(true); setMsg('');
    try {
      const store = storeRef.current;
      const reason = notes.trim();
      const fresh: DispatchBody = { source_location_id: source, destination_location_id: dest, items, ...(reason ? { notes: reason } : {}) };
      const resumed = store.resume(fresh);
      if (resumed.kind === 'conflict') { setMsg('The previous dispatch was not confirmed and the transfer changed. Check the list for the earlier transfer, then press Dispatch again.'); return; }
      let key: string; let body = fresh;
      if (resumed.kind === 'resume') { key = resumed.key; body = resumed.payload; } else { key = store.start(fresh, fresh).key; }
      try {
        await QuantityTransferService.dispatch({ ...body, idempotency_key: key });
      } catch (e) {
        const uncertain = isUncertainOutcome(e);
        store.settle(uncertain ? 'uncertain' : 'rejected');
        setMsg(uncertain ? 'Dispatch not confirmed. Press Dispatch again to retry safely, or check the list.' : apiErrorMessage(e, 'Failed to dispatch'));
        return;
      }
      store.settle('success');
      setCreating(false); setRows([emptyRow()]); setNotes(''); await load();
    } finally { lockRef.current = false; setBusy(false); }
  };

  const act = async (kind: 'receive' | 'cancel', line: QuantityTransfer['quantity_items'][number]) => {
    if (!detail || lockRef.current) return;
    const qty = Number(actionQty[line.id] ?? line.pending_qty);
    if (!(qty > 0) || qty > line.pending_qty) { setMsg('Enter a quantity up to the amount in transit'); return; }
    if (kind === 'cancel' && !window.confirm(`Return ${qty} of ${line.product_name} to the source location?`)) return;
    lockRef.current = true; setBusy(true); setMsg('');
    try {
      const body = { items: [{ product_id: line.product_id, qty, expected_pending_qty: line.pending_qty }] };
      const next = kind === 'receive' ? await QuantityTransferService.receive(detail.id, body) : await QuantityTransferService.cancel(detail.id, body);
      setDetail(next); setActionQty({}); await load();
    } catch (e) {
      setMsg(apiErrorMessage(e, `Failed to ${kind}`));
      try { setDetail(await QuantityTransferService.get(detail.id)); } catch { /* keep view */ }   // show the real state after any failure
    } finally { lockRef.current = false; setBusy(false); }
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-bold">Quantity Stock Transfers</h1>
        <button className="bg-blue-600 text-white px-4 py-2 rounded" onClick={() => { setCreating(true); setMsg(''); }}>New Transfer</button>
      </div>
      {msg && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-2 rounded mb-3">{msg}</div>}

      {creating && (
        <div className="bg-white shadow rounded p-4 mb-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <select className="border rounded p-2" value={source} onChange={(e) => changeSource(e.target.value ? Number(e.target.value) : '')}>
              <option value="">Source location</option>{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
            <select className="border rounded p-2" value={dest} onChange={(e) => setDest(e.target.value ? Number(e.target.value) : '')}>
              <option value="">Destination location</option>{locations.map((l) => <option key={l.id} value={l.id} disabled={l.id === source}>{l.name}</option>)}
            </select>
          </div>
          <input className="border rounded p-2 w-full" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)}
            placeholder="Reason (optional), e.g. Stock for the weekend sale at City Branch" aria-label="Reason" />
          {rows.map((r, i) => (
            <div key={i} className="flex gap-2 items-center">
              <select className="border rounded p-2 flex-1" value={r.product_id} onChange={(e) => setRow(i, { product_id: e.target.value ? Number(e.target.value) : '' })}>
                <option value="">Product</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <input className="border rounded p-2 w-28" type="number" min="0" step="any" placeholder="Qty" value={r.qty} onChange={(e) => setRow(i, { qty: e.target.value })} />
              {r.product_id !== '' && (
                <div className="w-40">
                  <UnitQuantityPicker
                    productId={r.product_id}
                    unitId={r.unit_id ?? null}
                    qty={r.qty}
                    content={r.package_content_qty}
                    side="stock"
                    onChange={({ unit_id, package_content_qty }: { unit_id: number; package_content_qty: string }) =>
                      setRows((cur) => cur.map((x, k) => (k === i ? { ...x, unit_id, package_content_qty } : x)))}
                    onPreview={(snap: { base_qty?: string; base_unit_id?: number } | null) =>
                      setRows((cur) => cur.map((x, k) => (k === i ? {
                        ...x, base_qty: snap?.base_qty ?? null, base_unit_id: snap?.base_unit_id ?? x.base_unit_id,
                      } : x)))}
                  />
                </div>
              )}
              <span className="text-sm text-gray-500 w-32">{r.available !== undefined ? `Available: ${r.available} (base)` : ''}</span>
              <button className="text-red-600" onClick={() => setRows(rows.length > 1 ? rows.filter((_, k) => k !== i) : rows)}>Remove</button>
            </div>
          ))}
          <div className="flex gap-2">
            <button className="px-3 py-1 bg-gray-100 rounded" onClick={() => setRows([...rows, emptyRow()])}>Add product</button>
            <button className="px-4 py-1 bg-indigo-600 text-white rounded disabled:opacity-50" disabled={busy} onClick={submit}>{busy ? 'Dispatching...' : 'Dispatch Transfer'}</button>
            <button className="px-3 py-1" disabled={busy} onClick={() => setCreating(false)}>Close</button>
          </div>
        </div>
      )}

      {detail && (
        <div className="bg-white shadow rounded p-4 mb-4">
          <div className="flex justify-between mb-2">
            <div className="font-semibold">{detail.transfer_no}: {detail.source_location_name ?? locName(detail.source_location_id)} to {detail.destination_location_name ?? locName(detail.destination_location_id)}
              <span className={`ml-2 px-2 text-xs rounded-full ${badge(detail.status)}`}>{detail.status.toUpperCase()}</span>
              {detail.notes && <div className="text-sm font-normal text-gray-600">Reason: {detail.notes}</div>}</div>
            <button onClick={() => setDetail(null)}>Close</button>
          </div>
          <table className="min-w-full text-sm">
            <thead><tr className="text-left text-gray-500"><th>Product</th><th>Sent (base)</th><th>Received</th><th>Cancelled</th><th>In transit</th><th /></tr></thead>
            <tbody>
              {detail.quantity_items.map((l) => (
                <tr key={l.id} className="border-t">
                  <td>{l.product_name}</td>
                  <td>{l.qty}{l.entered_unit_name && l.entered_qty != null && (
                    <span className="block text-xs text-gray-500" data-testid={`transfer-entered-${l.id}`}>
                      entered {formatQty(l.entered_qty)} {l.entered_unit_name}
                      {l.package_content_qty != null ? ` × ${formatQty(l.package_content_qty)}` : ''}
                    </span>)}
                  </td>
                  <td>{l.received_qty}</td><td>{l.cancelled_qty}</td><td>{l.pending_qty}</td>
                  <td className="text-right space-x-2">
                    {l.pending_qty > 0 && detail.status === 'pending' && (<>
                      <input className="border rounded p-1 w-20" type="number" min="0" step="any" value={actionQty[l.id] ?? String(l.pending_qty)} onChange={(e) => setActionQty({ ...actionQty, [l.id]: e.target.value })} />
                      <button className="text-indigo-600 disabled:opacity-50" disabled={busy} onClick={() => act('receive', l)}>Receive</button>
                      <button className="text-red-600 disabled:opacity-50" disabled={busy} onClick={() => act('cancel', l)}>Cancel</button>
                    </>)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="bg-white shadow rounded-lg overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50"><tr>
            {['Transfer No', 'Date', 'Source', 'Destination', 'Reason', 'In transit', 'Status', ''].map((h) => <th key={h} className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>)}
          </tr></thead>
          <tbody className="divide-y divide-gray-200">
            {transfers.map((t) => (
              <tr key={t.id}>
                <td className="px-6 py-3">{t.transfer_no}</td>
                <td className="px-6 py-3">{transferDay(t)}</td>
                <td className="px-6 py-3">{t.source_location_name ?? locName(t.source_location_id)}</td>
                <td className="px-6 py-3">{t.destination_location_name ?? locName(t.destination_location_id)}</td>
                <td className="px-6 py-3 max-w-[16rem] truncate" title={t.notes ?? ''}>{t.notes || '-'}</td>
                <td className="px-6 py-3">{t.quantity_items.reduce((s, l) => s + l.pending_qty, 0)}</td>
                <td className="px-6 py-3"><span className={`px-2 text-xs rounded-full ${badge(t.status)}`}>{t.status.toUpperCase()}</span></td>
                <td className="px-6 py-3 text-right"><button className="text-indigo-600" onClick={() => { setDetail(t); setActionQty({}); setMsg(''); }}>View</button></td>
              </tr>
            ))}
            {transfers.length === 0 && <tr><td colSpan={7} className="px-6 py-4 text-center text-gray-500">No quantity transfers found</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
