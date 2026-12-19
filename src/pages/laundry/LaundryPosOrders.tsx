// POS "Orders" view: order list with status tabs on the left, the selected order's full detail
// (mark ready, handover + payment, billing, cancel, reprint) in a panel on the right.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import toast from "react-hot-toast";
import { Eye, MapPin, Search, X } from "lucide-react";
import { inputCls } from "../../components/Billing/billingStyles";
import { apiErrorMessage } from "../../utils/apiError";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import LaundryPosOrderPanel from "./LaundryPosOrderPanel";
import { OrderTripDetails, OrderTypeBadge } from "./LaundryOrderTrip";
import { Empty, PaymentBadge, StatusBadge } from "./LaundryCommon";
import { longDate } from "../../utils/laundryPrint";
import { lineLabel, money, shortDateTime } from "./laundryFormat";
import { settledWithin } from "../../utils/money";

const TABS: { key: string; label: string; params: Record<string, unknown> }[] = [
  { key: "process", label: "In process", params: { queue: "process" } },
  { key: "ready", label: "Ready", params: { queue: "ready" } },
  { key: "out", label: "Out for delivery", params: { trip: "out" } },
  { key: "done", label: "Delivered", params: { status: "DELIVERED" } },
  { key: "all", label: "All", params: { include_cancelled: false } },
];

const PAGE = 200;

export default function LaundryPosOrders({ initialOrderId, initialTab, toolbar }: { initialOrderId?: number; initialTab?: string; toolbar?: ReactNode }) {
  const [tab, setTab] = useState(TABS.some((t) => t.key === initialTab) ? (initialTab as string) : "process");
  const [q, setQ] = useState("");
  const [applied, setApplied] = useState("");
  const [rows, setRows] = useState<LaundryAny[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<number | null>(initialOrderId ?? null);
  const [pages, setPages] = useState(1); // "Load more" pages shown; the server gives at most PAGE rows per call
  const [total, setTotal] = useState(0);
  const seq = useRef(0);
  const [peek, setPeek] = useState<LaundryAny>(null);
  const openPeek = async (id: number) => {
    try {
      setPeek(await laundryApi.order(id));
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not load the order."));
    }
  };

  const load = useCallback(() => {
    const id = ++seq.current;
    const params: Record<string, unknown> = { limit: PAGE, ...(TABS.find((t) => t.key === tab)?.params || {}) };
    if (applied) params.q = applied;
    (async () => {
      const items: LaundryAny[] = [];
      let found = 0;
      for (let page = 0; page < pages; page += 1) {
        const data: LaundryAny = await laundryApi.orders(page ? { ...params, offset: page * PAGE } : params);
        items.push(...(data.items || []));
        found = Number(data.total ?? items.length);
        if (items.length >= found) break;
      }
      if (id === seq.current) { setRows(items); setTotal(found); }
    })()
      .catch((error) => toast.error(apiErrorMessage(error, "Could not load orders.")))
      .finally(() => { if (id === seq.current) setLoading(false); });
  }, [tab, applied, pages]);

  useEffect(() => { load(); }, [load]);

  // Search box: plain text filters the list; a scanned tag/QR/order code opens that order directly.
  const runSearch = async () => {
    const text = q.trim();
    const isScan = /^LQ:/i.test(text) || /^[A-Za-z]{2}\d+-\d+$/.test(text.replace(/\s/g, ""));
    if (isScan) {
      try {
        const result = await laundryApi.lookup(text);
        const first = (result.orders || [])[0];
        if (first) {
          setSelected(first.id);
          setQ("");
          return;
        }
      } catch (error) {
        toast.error(apiErrorMessage(error, "Lookup failed."));
        return;
      }
    }
    if (text !== applied) { setLoading(true); setPages(1); }
    setApplied(text);
  };

  return (
    <div className="grid h-full min-h-0 gap-3 lg:grid-cols-2 lg:grid-rows-[minmax(0,1fr)]">
      <div className={`flex min-h-0 flex-col gap-2 ${selected ? "max-lg:hidden" : ""}`}>
        {toolbar ? <div className="flex items-center gap-1">{toolbar}</div> : null}
        <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); void runSearch(); }}>
          <input className={`${inputCls} flex-1`} aria-label="Search orders" placeholder="Token, order no., name, mobile or scan tag"
            value={q} onChange={(e) => { setQ(e.target.value); if (!e.target.value) { setApplied(""); setPages(1); } }} />
          <button type="submit" aria-label="Search" className="rounded-lg border border-slate-300 bg-white px-3 text-[#102c57] hover:border-[#0146AD]"><Search size={15} /></button>
        </form>
        <div className="flex border-b border-slate-300" role="tablist" aria-label="Order status">
          {TABS.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key}
              className={`-mb-px flex-1 border-b-2 px-2 py-2.5 text-sm font-semibold ${tab === t.key ? "border-[#0146AD] bg-blue-50 text-[#0146AD]" : "border-transparent text-slate-600 hover:bg-slate-50 hover:text-[#102c57]"}`}
              onClick={() => { if (t.key !== tab) { setLoading(true); setPages(1); setTab(t.key); } }}>{t.label}</button>
          ))}
        </div>
        <div className="flex-1 space-y-1.5 overflow-y-auto pr-1 min-h-0">
          {loading ? <div className="p-4 text-sm text-slate-500">Loading…</div> : null}
          {!loading && !rows.length ? <Empty>No orders here.</Empty> : null}
          {rows.map((o) => (
            <div key={o.id} role="button" tabIndex={0} onClick={() => setSelected(o.id)} onKeyDown={(e) => { if (e.key === "Enter") setSelected(o.id); }}
              className={`cursor-pointer rounded border p-3 ${selected === o.id ? "border-[#0146AD] bg-blue-50" : "border-slate-200 bg-white hover:border-slate-400"}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-lg font-bold text-[#102c57]">{o.token_display ?? o.order_no}</span>
                  {o.token_display ? <span className="ml-2 text-xs text-slate-500">{o.order_no}</span> : null}
                  <div className="truncate text-sm text-slate-800">{o.customer_name}</div>
                </div>
                <div className="flex items-start gap-2">
                  <div className="text-right">
                    <div className="text-sm font-bold">{money(o.grand_total)}</div>
                    {Number(o.balance) > settledWithin() ? <div className="text-[11px] font-semibold text-red-600">Due {money(o.balance)}</div> : null}
                  </div>
                  <button type="button" aria-label={`View ${o.order_no}`} title="View items"
                    className="rounded border border-slate-300 p-1.5 text-[#102c57] hover:border-[#0146AD] hover:bg-white"
                    onClick={(e) => { e.stopPropagation(); void openPeek(o.id); }}><Eye size={16} /></button>
                </div>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <StatusBadge status={o.status} />
                <PaymentBadge status={o.payment_status} />
                <OrderTypeBadge order={o} />
                <span className="text-xs text-slate-500">{o.pieces_delivered ? `${o.pieces_delivered}/${o.pieces_total} delivered` : `${o.pieces_ready}/${o.pieces_total} ready`}</span>
              </div>
              {o.trip ? (
                <div className="mt-1 flex items-center gap-1 truncate text-xs text-slate-600">
                  <MapPin size={12} className="shrink-0 text-slate-400" />
                  <span className="truncate">{o.trip.address || "No address"}{o.trip.staff ? ` · ${o.trip.staff}` : ""}</span>
                </div>
              ) : null}
              {o.promised_at ? <div className="mt-1 text-[11px] text-slate-400">Due {shortDateTime(o.promised_at)}</div> : null}
            </div>
          ))}
          {!loading && rows.length < total ? (
            <button type="button" className="w-full rounded border border-slate-300 bg-white py-2 text-sm font-semibold text-[#102c57] hover:border-[#0146AD]"
              onClick={() => setPages((n) => n + 1)}>Load more ({rows.length} of {total})</button>
          ) : null}
        </div>
      </div>
      <div className={`min-w-0 rounded-lg border border-slate-200 bg-white p-3 lg:overflow-y-auto ${selected ? "" : "max-lg:hidden"}`}>
        {selected ? (
          <LaundryPosOrderPanel key={selected} orderId={selected} onChanged={load} onClose={() => setSelected(null)} />
        ) : (
          <div className="flex h-full min-h-[40vh] items-center justify-center text-sm text-slate-400">Pick an order from the list.</div>
        )}
      </div>
      {peek ? (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/40 p-3" role="dialog" aria-label="Order items" onClick={() => setPeek(null)}>
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-lg bg-white p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-start justify-between">
              <div>
                <div className="text-lg font-bold text-[#102c57]">{peek.token_display ? `Token ${peek.token_display}` : peek.order_no}</div>
                <div className="text-sm text-slate-700">{peek.customer_name}{peek.customer_mobile ? ` · ${peek.customer_mobile}` : ""}</div>
                <div className="text-xs text-slate-500">{peek.order_no} · {longDate(peek.token_date)}</div>
              </div>
              <button type="button" aria-label="Close" className="rounded p-1 text-slate-500 hover:bg-slate-100" onClick={() => setPeek(null)}><X size={16} /></button>
            </div>
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <StatusBadge status={peek.status} />
              <PaymentBadge status={peek.payment_status} />
              <OrderTypeBadge order={peek} />
              <span className="text-xs text-slate-500">{peek.pieces_delivered ? `${peek.pieces_delivered}/${peek.pieces_total} delivered` : `${peek.pieces_ready}/${peek.pieces_total} ready`}</span>
            </div>
            <div className="mb-2"><OrderTripDetails order={peek} /></div>
            <div className="rounded border border-slate-200">
              {(peek.lines || []).map((l: LaundryAny) => (
                <div key={l.id} className="flex justify-between border-b border-slate-100 px-2 py-1.5 text-sm"><span>{lineLabel(l)}</span><span>{money(l.amount)}</span></div>
              ))}
              {(peek.addons || []).map((a: LaundryAny) => (
                <div key={a.id} className="flex justify-between border-b border-slate-100 px-2 py-1.5 text-sm"><span>+ {a.name} × {Number(a.qty)}</span><span>{money(a.amount)}</span></div>
              ))}
              <div className="flex justify-between px-2 py-1.5 text-sm font-bold text-[#102c57]"><span>Total · {peek.pieces_total} pieces</span><span>{money(peek.grand_total)}</span></div>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded border border-slate-200 p-1.5"><div className="text-slate-500">Paid</div><div className="font-semibold">{money(peek.invoice?.paid ?? Number(peek.grand_total || 0) - Number(peek.balance || 0))}</div></div>
              <div className="rounded border border-slate-200 p-1.5"><div className="text-slate-500">Balance</div><div className={`font-semibold ${Number(peek.balance) > settledWithin() ? "text-red-600" : ""}`}>{money(peek.balance)}</div></div>
              <div className="rounded border border-slate-200 p-1.5"><div className="text-slate-500">Due</div><div className="font-semibold">{peek.promised_at ? shortDateTime(peek.promised_at) : "-"}</div></div>
            </div>
            {peek.notes ? <p className="mt-2 text-sm text-slate-600">Note: {peek.notes}</p> : null}
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" className="rounded border border-slate-300 px-3 py-1.5 text-sm font-semibold text-[#102c57]" onClick={() => setPeek(null)}>Close</button>
              <button type="button" className="rounded bg-[#0146AD] px-3 py-1.5 text-sm font-semibold text-white" onClick={() => { setSelected(peek.id); setPeek(null); }}>Open order</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
