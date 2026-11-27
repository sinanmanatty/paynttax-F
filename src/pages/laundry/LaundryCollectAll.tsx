// "Collect all ready" for one customer (spec v5 section 12.3): one handover and one
// existing Receipt PER ORDER, each through the normal handover endpoint (same rules,
// branch scope and idempotency). Orders are processed one by one; a failure stops
// nothing that already succeeded and is reported per order.
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { selectCls } from "../../components/Billing/billingStyles";
import { apiErrorMessage } from "../../utils/apiError";
import { laundryApi, newRequestKey, type LaundryAny } from "../../services/laundry/laundryService";
import { btnPrimary, btnSecondary, cardCls } from "./LaundryCommon";
import { money, narrow } from "./laundryFormat";

export default function LaundryCollectAll({ customer, onDone }: { customer: LaundryAny; onDone: () => void }) {
  const [orders, setOrders] = useState<LaundryAny[] | null>(null);
  const [payment, setPayment] = useState<LaundryAny>(null);
  const [method, setMethod] = useState("CASH");
  const [bankId, setBankId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<string[]>([]);

  useEffect(() => {
    laundryApi.customerSummary(customer.id)
      .then((data: LaundryAny) => setOrders((data.orders || []).filter((o: LaundryAny) => o.pieces_ready > 0 && o.status !== "DELIVERED")))
      .catch(() => setOrders([]));
    laundryApi.bootstrap().then((b: LaundryAny) => setPayment(b.payment)).catch(() => setPayment(null));
  }, [customer.id]);

  const total = (orders || []).reduce((sum, o) => sum + Number(o.balance || 0), 0);
  const needsBank = (payment?.modes || []).find((m: LaundryAny) => m.code === method)?.needs_bank;

  const collect = async () => {
    if (!orders?.length) return;
    setBusy(true);
    const lines: string[] = [];
    for (const summary of orders) {
      try {
        const detail = await laundryApi.order(summary.id);
        const ready = (detail.pieces || []).filter((p: LaundryAny) => p.status === "READY").map((p: LaundryAny) => p.id);
        if (!ready.length) {
          lines.push(`${detail.order_no}: nothing ready`);
          continue;
        }
        const balance = Number(detail.invoice?.balance || 0);
        await laundryApi.handover(detail.id, {
          idempotency_key: newRequestKey("ho"), garment_ids: ready, version: detail.version,
          payment: balance > 0 ? { method, amount: balance, bank_id: bankId } : null, verification: "mobile",
        });
        lines.push(`${detail.order_no}: ${ready.length} pieces handed over${balance > 0 ? `, ${money(balance)} collected` : ""}`);
      } catch (error) {
        lines.push(`${summary.order_no}: not handed over: ${apiErrorMessage(error, "failed")}`);
      }
    }
    setResults(lines);
    setBusy(false);
    toast.success("Collect all ready finished");
    onDone();
  };

  return (
    <div className={`${cardCls} mt-2`}>
      <div className="mb-1 text-sm font-semibold text-[#102c57]">Collect all ready: {customer.name}</div>
      {orders === null ? <p className="text-xs text-slate-500">Loading…</p> : null}
      {orders && !orders.length ? <p className="text-xs text-slate-500">No ready pieces in this branch.</p> : null}
      {orders && orders.length ? (
        <>
          {orders.map((o) => (
            <div key={o.id} className="flex justify-between text-sm">
              <span>{o.order_no}{o.token_display ? ` · token ${o.token_display}` : ""} · {o.pieces_ready} ready</span><span>{money(o.balance)}</span>
            </div>
          ))}
          <div className="mt-1 flex justify-between text-sm font-semibold"><span>Total due</span><span>{money(total)}</span></div>
          <div className="mt-2 flex flex-wrap gap-2">
            <select className={`${narrow(selectCls)} w-40`} aria-label="Payment mode" value={method} onChange={(e) => { setMethod(e.target.value); setBankId(null); }}>
              {(payment?.modes || [{ code: "CASH", label: "Cash" }]).map((m: LaundryAny) => <option key={m.code} value={m.code}>{m.label}</option>)}
            </select>
            {needsBank ? (
              <select className={`${narrow(selectCls)} w-48`} aria-label="Bank" value={bankId ?? ""} onChange={(e) => setBankId(e.target.value ? Number(e.target.value) : null)}>
                <option value="">Choose bank</option>
                {(payment?.banks || []).map((b: LaundryAny) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            ) : null}
            <button type="button" className={btnPrimary} disabled={busy || (needsBank && total > 0 && !bankId)} onClick={() => void collect()}>
              {busy ? "Handing over…" : `Hand over all (${orders.length} orders)`}
            </button>
          </div>
        </>
      ) : null}
      {results.length ? (
        <div className="mt-2 space-y-0.5 text-xs">
          {results.map((r) => <div key={r}>{r}</div>)}
          <button type="button" className={btnSecondary} onClick={() => setResults([])}>Close</button>
        </div>
      ) : null}
    </div>
  );
}
