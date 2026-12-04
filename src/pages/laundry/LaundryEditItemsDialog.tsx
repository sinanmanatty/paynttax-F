// Change the items of an order that has no money on it yet. The server cancels the old invoice, posts a new
// one and keeps the rate of every line already on the order. "Check total" always comes before saving.
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Trash2, X } from "lucide-react";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import Select from "../../components/common/Select";
import { apiErrorMessage } from "../../utils/apiError";
import { laundryApi, newRequestKey, type LaundryAny } from "../../services/laundry/laundryService";
import { btnPrimary, btnSecondary } from "./LaundryCommon";
import { money, narrow } from "./laundryFormat";

type Line = { key: string; line_id?: number; garment_type_id: number | null; service_id: number; label: string; perKg: boolean; qty: string; bags: string; rate: number };
type Addon = { key: string; addon_id: number; line_id: number | null; label: string };

export default function LaundryEditItemsDialog({ order, boot, onDone, onClose }: {
  order: LaundryAny; boot: LaundryAny; onDone: () => void; onClose: () => void;
}) {
  const services = useMemo(() => new Map<number, LaundryAny>((boot?.services || []).map((s: LaundryAny) => [s.id, s])), [boot]);
  const garments = useMemo(() => new Map<number, LaundryAny>((boot?.garments || []).map((g: LaundryAny) => [g.id, g])), [boot]);
  // Every priced combination; the branch price wins over the all-branch one.
  const choices = useMemo(() => {
    const found = new Map<string, { value: string; label: string; garment: number | null; service: number; perKg: boolean; rate: number; branch: boolean }>();
    for (const p of (boot?.prices || []) as LaundryAny[]) {
      const service = services.get(p.service_id);
      const garment = p.garment_type_id ? garments.get(p.garment_type_id) : null;
      if (!service) continue;
      const perKg = service.pricing_basis === "per_kg";
      if (perKg ? !!p.garment_type_id : !garment) continue;
      const value = `${p.garment_type_id ?? 0}:${p.service_id}`;
      if (found.get(value)?.branch) continue;
      found.set(value, { value, garment: perKg ? null : p.garment_type_id, service: p.service_id, perKg, rate: Number(p.rate), branch: !!p.branch_id,
        label: perKg ? `${service.name} (per kg)` : `${garment.name} · ${service.name}` });
    }
    return [...found.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [boot, services, garments]);

  const [lines, setLines] = useState<Line[]>(() => (order.lines || []).map((l: LaundryAny) => ({
    key: `L${l.id}`, line_id: l.id, garment_type_id: l.garment_type_id, service_id: l.service_id,
    label: String(l.description),
    perKg: l.pricing_basis === "per_kg", qty: String(Number(l.qty)), bags: String(l.piece_count), rate: Number(l.rate),
  })));
  const [addons, setAddons] = useState<Addon[]>(() => (order.addons || []).filter((a: LaundryAny) => !a.is_extra)
    .map((a: LaundryAny) => ({ key: `A${a.id}`, addon_id: a.addon_id, line_id: a.line_id ?? null, label: a.name })));
  const [extras, setExtras] = useState<{ key: string; name: string; amount: string }[]>(() => (order.addons || [])
    .filter((a: LaundryAny) => a.is_extra).map((a: LaundryAny) => ({ key: `X${a.id}`, name: a.name, amount: String(a.amount) })));
  const hasDiscount = Number(order.discount_amount) > 0;
  const [keepDiscount, setKeepDiscount] = useState(true);
  const [reason, setReason] = useState("");
  const [checked, setChecked] = useState<{ body: string; total: number; pieces: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(() => newRequestKey("edit"));

  const request = {
    version: order.version, keep_discount: keepDiscount,
    lines: lines.map((l) => ({
      line_id: l.line_id ?? null, garment_type_id: l.garment_type_id, service_id: l.service_id,
      qty: Number(l.qty) || 0, piece_count: l.perKg ? Number(l.bags) || 1 : null,
    })),
    addons: addons.map((a) => ({ addon_id: a.addon_id, line_id: a.line_id })),
    extra_charges: extras.filter((c) => c.name.trim() || c.amount.trim()).map((c) => ({ name: c.name.trim(), amount: Number(c.amount) || 0 })),
  };
  const signature = JSON.stringify(request);
  const fresh = checked?.body === signature ? checked : null;
  const valid = lines.length > 0 && lines.every((l) => Number(l.qty) > 0);

  const setLine = (k: string, patch: Partial<Line>) => setLines((all) => all.map((l) => (l.key === k ? { ...l, ...patch } : l)));
  const add = (value: string) => {
    const choice = choices.find((c) => c.value === value);
    if (!choice) return;
    setLines((all) => [...all, { key: newRequestKey("n"), garment_type_id: choice.garment, service_id: choice.service,
      label: choice.label, perKg: choice.perKg, qty: "1", bags: "1", rate: choice.rate }]);
  };

  const check = async () => {
    setBusy(true);
    try {
      const result = await laundryApi.changeItems(order.id, { ...request, preview: true });
      setChecked({ body: signature, total: Number(result.preview.grand_total), pieces: Number(result.preview.pieces_total) });
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not work out the new total."));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!fresh) return;
    setBusy(true);
    try {
      const result = await laundryApi.changeItems(order.id, { ...request, idempotency_key: key, reason: reason.trim(), client_total: fresh.total });
      toast.success(result.invoice_no ? `Items changed. New invoice ${result.invoice_no}. Print the tags and receipt again.` : "Items changed");
      onDone();
    } catch (error) {
      toast.error(apiErrorMessage(error, "The items were not changed."));
      // The server answered with a refusal: nothing was saved, so the next try is a new request.
      if ((error as { response?: unknown })?.response) setKey(newRequestKey("edit"));
    } finally {
      setBusy(false);
    }
  };

  const remove = (label: string, onClick: () => void) => (
    <button type="button" aria-label={label} className="rounded p-1 text-red-600 hover:bg-red-50" onClick={onClick}><Trash2 size={14} /></button>
  );

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 p-3" role="dialog" aria-label="Change items">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-lg bg-white p-4 shadow-xl">
        <div className="mb-3 flex items-start justify-between">
          <div className="text-base font-bold text-[#102c57]">Change items · {order.token_display ? `Token ${order.token_display}` : order.order_no}</div>
          <button type="button" aria-label="Close" className="rounded p-1 text-slate-500 hover:bg-slate-100" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="space-y-3 text-sm">
          <div className="space-y-1 rounded border border-slate-200 p-2">
            {lines.map((l) => (
              <div key={l.key} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate">{l.label} <span className="text-xs text-slate-500">@ {money(l.rate)}</span></span>
                <input className={`${narrow(inputCls)} h-8 w-20 text-right`} type="number" min="0" step={l.perKg ? "0.1" : "1"}
                  aria-label={`${l.perKg ? "Weight" : "Quantity"} ${l.label}`} value={l.qty} onChange={(e) => setLine(l.key, { qty: e.target.value })} />
                {l.perKg ? (
                  <>
                    <span className="text-xs">kg</span>
                    <input className={`${narrow(inputCls)} h-8 w-16 text-right`} type="number" min="1" step="1" aria-label={`Bags ${l.label}`}
                      value={l.bags} onChange={(e) => setLine(l.key, { bags: e.target.value })} />
                    <span className="text-xs">bags</span>
                  </>
                ) : null}
                {remove(`Remove ${l.label}`, () => { setLines((all) => all.filter((x) => x.key !== l.key)); setAddons((all) => all.filter((a) => !l.line_id || a.line_id !== l.line_id)); })}
              </div>
            ))}
            <Select className={`${selectCls} h-9`} aria-label="Add item" value="" onChange={(e) => add(e.target.value)}>
              <option value="">+ Add item…</option>
              {choices.map((c) => <option key={c.value} value={c.value}>{c.label} · {money(c.rate)}</option>)}
            </Select>
          </div>
          {addons.length || (boot?.addons || []).length ? (
            <div className="space-y-1 rounded border border-slate-200 p-2">
              {addons.map((a) => (
                <div key={a.key} className="flex items-center justify-between"><span>{a.label}</span>
                  {remove(`Remove ${a.label}`, () => setAddons((all) => all.filter((x) => x.key !== a.key)))}</div>
              ))}
              <Select className={`${selectCls} h-9`} aria-label="Add add-on" value="" onChange={(e) => {
                const found = (boot?.addons || []).find((a: LaundryAny) => String(a.id) === e.target.value);
                if (found) setAddons((all) => [...all, { key: newRequestKey("a"), addon_id: found.id, line_id: null, label: found.name }]);
              }}>
                <option value="">+ Add add-on…</option>
                {(boot?.addons || []).filter((a: LaundryAny) => !addons.some((x) => x.addon_id === a.id))
                  .map((a: LaundryAny) => <option key={a.id} value={a.id}>{a.name} · {money(a.rate)}</option>)}
              </Select>
            </div>
          ) : null}
          {extras.map((c) => (
            <div key={c.key} className="flex items-center gap-2">
              <input className={`${inputCls} h-8`} aria-label="Extra charge name" value={c.name}
                onChange={(e) => setExtras((all) => all.map((x) => (x.key === c.key ? { ...x, name: e.target.value } : x)))} />
              <input className={`${narrow(inputCls)} h-8 w-24 text-right`} type="number" min="0" aria-label="Extra charge amount" value={c.amount}
                onChange={(e) => setExtras((all) => all.map((x) => (x.key === c.key ? { ...x, amount: e.target.value } : x)))} />
              {remove("Remove extra charge", () => setExtras((all) => all.filter((x) => x.key !== c.key)))}
            </div>
          ))}
          {hasDiscount ? (
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={keepDiscount} onChange={(e) => setKeepDiscount(e.target.checked)} />
              Keep {order.offer_name ? `offer ${order.offer_name}` : `discount ${money(order.discount_amount)}`}
            </label>
          ) : null}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="edit-reason">Reason</label>
            <input id="edit-reason" className={`${inputCls} h-10`} maxLength={150} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <div className="flex justify-between rounded bg-slate-50 p-2">
            <span>Total now {money(order.grand_total)}</span>
            <span className="font-bold text-[#102c57]">{fresh ? `New total ${money(fresh.total)} · ${fresh.pieces} pcs` : "Check the new total"}</span>
          </div>
          <p className="text-xs text-slate-500">The old invoice is cancelled and a new one is made with today's date. Items already on the order keep their price.</p>
          <div className="flex gap-2">
            <button type="button" className={`${btnSecondary} flex-1`} disabled={busy} onClick={onClose}>Close</button>
            <button type="button" className={`${btnSecondary} flex-1`} disabled={busy || !valid} onClick={() => void check()}>Check total</button>
            <button type="button" className={`${btnPrimary} flex-1`} disabled={busy || !fresh || reason.trim().length < 3} onClick={() => void save()}>{busy ? "Please wait…" : "Save new items"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
