// Laundry Billing: only orders whose every piece is Ready. Staff review the order, collect the
// amount due (existing Receipt, never twice) and print the customer invoice. The order's posted
// Service Invoice is the invoice; billing never creates a second one and never marks it delivered.
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { Printer, Search } from "lucide-react";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import { apiErrorMessage } from "../../utils/apiError";
import { useAuthStore } from "../../store/authStore";
import { hasPermission } from "../../utils/permissionAliases";
import { laundryApi, newRequestKey, type LaundryAny } from "../../services/laundry/laundryService";
import { longDate, printLaundryInvoice, type PrintChannel } from "../../utils/laundryPrint";
import { Empty, LaundryShell, PaymentBadge, btnPrimary, btnSecondary, cardCls, tdCls, thCls } from "./LaundryCommon";
import { money, narrow } from "./laundryFormat";

export async function printOrderInvoice(orderId: number, channel: PrintChannel, reprint: boolean): Promise<boolean> {
  try {
    const payload = await laundryApi.invoice(orderId);
    const ok = await printLaundryInvoice(payload, channel, reprint);
    await laundryApi.printEvent(orderId, { kind: "invoice", result: ok ? (channel === "qz" ? "printed" : "browser") : "failed", reprint });
    if (!ok) toast.error("Printing failed. Try Browser print.");
    return ok;
  } catch (error) {
    toast.error(apiErrorMessage(error, "Could not load the invoice."));
    return false;
  }
}

function Amount({ label, value, strong, tone }: { label: string; value: unknown; strong?: boolean; tone?: string }) {
  return (
    <div className={`flex justify-between py-0.5 text-sm ${strong ? "font-bold text-[#102c57]" : "text-slate-700"} ${tone ?? ""}`}>
      <span>{label}</span><span>{money(value)}</span>
    </div>
  );
}

export default function LaundryBillingPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useSearchParams();
  const permissions = useAuthStore((s) => s.permissions);
  const canCollect = hasPermission(permissions, "RECEIPT");
  const [filters, setFilters] = useState({ q: "", payment_status: "", order_type: "", token_date: "" });
  const [rows, setRows] = useState<LaundryAny[]>([]);
  const [loading, setLoading] = useState(false);
  const [boot, setBoot] = useState<LaundryAny>(null);
  const [order, setOrder] = useState<LaundryAny>(null);
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [payLater, setPayLater] = useState(false);
  const [pay, setPay] = useState({ method: "CASH", amount: 0, bankId: null as number | null });
  const [billKey, setBillKey] = useState(newRequestKey("bill"));
  const [done, setDone] = useState<LaundryAny>(null);
  const selectedId = Number(search.get("order") || 0);

  const load = useCallback(() => {
    setLoading(true);
    laundryApi.billingList({ ...filters, q: filters.q || undefined, payment_status: filters.payment_status || undefined,
      order_type: filters.order_type || undefined, token_date: filters.token_date || undefined })
      .then((data: LaundryAny) => setRows(data?.items || []))
      .catch((error) => toast.error(apiErrorMessage(error, "Could not load orders.")))
      .finally(() => setLoading(false));
  }, [filters]);

  useEffect(load, [load]);
  useEffect(() => {
    laundryApi.bootstrap().then(setBoot).catch(() => setBoot(null));
  }, []);
  useEffect(() => {
    if (!selectedId) {
      setOrder(null);
      return;
    }
    laundryApi.billingView(selectedId)
      .then((data: LaundryAny) => {
        setOrder(data);
        setConfirmed(false);
        setPayLater(false);
        setBillKey(newRequestKey("bill"));
        setPay((p) => ({ ...p, amount: Number(data?.billing?.amount_due || 0) }));
      })
      .catch((error) => toast.error(apiErrorMessage(error, "Order not found.")));
  }, [selectedId]);

  const open = (id: number) => {
    setDone(null);
    setSearch({ order: String(id) });
  };
  const modes = boot?.payment?.modes || [{ code: "CASH", label: "Cash", needs_bank: false }];
  const needsBank = modes.find((m: LaundryAny) => m.code === pay.method)?.needs_bank;
  const b = order?.billing;
  const due = Number(b?.amount_due || 0);
  const collect = Math.min(Math.max(Number(pay.amount) || 0, 0), due);
  const remaining = Math.max(due - collect, 0);
  const shortPay = remaining > 0.009;
  const reasons: string[] = b?.reasons || [];
  const canBill = !!order && !order.billed && !reasons.length && confirmed && !busy
    && (!shortPay || payLater) && (collect <= 0 || (canCollect && (!needsBank || pay.bankId)));

  const submit = async () => {
    if (!order) return;
    setBusy(true);
    try {
      const result = await laundryApi.bill(order.id, {
        idempotency_key: billKey, version: order.version, confirm_ready: true, allow_balance: shortPay && payLater,
        payment: collect > 0 ? { method: pay.method, amount: collect, bank_id: pay.bankId } : null,
      });
      setOrder(result.order);
      setDone(result.order);
      toast.success(result.replay ? "This order was already billed." : "Order billed");
      load();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Billing failed."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <LaundryShell title="Billing" subtitle="Orders with every piece ready. Collect payment and print the invoice.">
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={14} className="absolute left-2 top-2.5 text-slate-400" />
          <input className={`${inputCls} pl-7`} placeholder="Token, order no, name or mobile" value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
        </div>
        <select className={`${narrow(selectCls)} w-40`} aria-label="Payment" value={filters.payment_status}
          onChange={(e) => setFilters({ ...filters, payment_status: e.target.value })}>
          <option value="">All payments</option><option value="UNPAID">Not paid</option>
          <option value="PARTIAL">Part paid</option><option value="PAID">Paid</option>
        </select>
        <select className={`${narrow(selectCls)} w-44`} aria-label="Order type" value={filters.order_type}
          onChange={(e) => setFilters({ ...filters, order_type: e.target.value })}>
          <option value="">Counter & delivery</option><option value="counter">Customer collects</option>
          <option value="delivery">Home delivery</option>
        </select>
        <input type="date" className={`${narrow(inputCls)} w-40`} aria-label="Token date" value={filters.token_date}
          onChange={(e) => setFilters({ ...filters, token_date: e.target.value })} />
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          {rows.length ? (
            <table className="w-full min-w-[760px]">
              <thead><tr>{["Token", "Date", "Order", "Customer", "Pcs", "Amount", "Discount", "Paid", "Due", ""].map((h) =>
                <th key={h} className={thCls}>{h}</th>)}</tr></thead>
              <tbody>
                {rows.map((o) => (
                  <tr key={o.id} className={`cursor-pointer hover:bg-slate-50 ${o.id === selectedId ? "bg-blue-50" : ""}`} onClick={() => open(o.id)}>
                    <td className={`${tdCls} font-bold text-[#102c57]`}>{o.token_display || "-"}</td>
                    <td className={tdCls}>{longDate(o.token_date)}</td>
                    <td className={tdCls}>{o.order_no}{o.order_type === "delivery" || o.order_type === "pickup_delivery" ? <div className="text-[11px] text-amber-700">Home delivery</div> : null}</td>
                    <td className={tdCls}>{o.customer_name}<div className="text-[11px] text-slate-500">{o.customer_mobile}</div></td>
                    <td className={tdCls}>{o.pieces_total}</td>
                    <td className={`${tdCls} text-right`}>{money(o.grand_total)}</td>
                    <td className={`${tdCls} text-right`}>{money(o.discount_amount)}</td>
                    <td className={`${tdCls} text-right`}>{money(o.paid)}</td>
                    <td className={`${tdCls} text-right font-semibold`}>{money(o.balance)}</td>
                    <td className={tdCls}><span className="rounded-full border border-green-200 bg-green-50 px-2 py-0.5 text-[11px] font-semibold text-green-700">All ready</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <Empty>{loading ? "Loading…" : "No order is waiting for billing. Orders appear here when every piece is ready."}</Empty>}
        </div>

        <div className={cardCls}>
          {!order ? <p className="text-sm text-slate-500">Choose an order to bill.</p> : (
            <>
              <div className="mb-2 flex items-start justify-between gap-2">
                <div>
                  <div className="text-lg font-bold text-[#102c57]">{order.token_display ? `Token ${order.token_display}` : order.order_no}</div>
                  <div className="text-xs text-slate-500">{order.order_no} · {longDate(order.token_date)} · {order.customer_name} · {order.customer_mobile}</div>
                </div>
                <PaymentBadge status={order.payment_status} />
              </div>
              <div className="mb-2 max-h-48 overflow-y-auto rounded border border-slate-100">
                {(order.lines || []).map((l: LaundryAny) => (
                  <div key={l.id} className="flex justify-between border-b border-slate-100 px-2 py-1 text-sm">
                    <span>{l.description} × {Number(l.qty)}</span><span>{money(l.amount)}</span>
                  </div>
                ))}
                {(order.addons || []).map((a: LaundryAny) => (
                  <div key={a.id} className="flex justify-between border-b border-slate-100 px-2 py-1 text-sm">
                    <span>+ {a.name} × {Number(a.qty)}</span><span>{money(a.amount)}</span>
                  </div>
                ))}
                <div className="px-2 py-1 text-xs text-slate-500">{order.pieces_ready} of {order.pieces_total} pieces ready</div>
              </div>
              <div className="mb-2 rounded-lg bg-slate-50 p-2">
                <Amount label="Order total" value={b.order_total + b.discount} />
                {b.discount ? <Amount label={b.offer_name ? `Discount (${b.offer_name})` : "Discount"} value={-b.discount} /> : null}
                <Amount label="Net amount" value={b.order_total} strong />
                <Amount label="Advance paid" value={b.advance_paid} />
                <Amount label="Previously paid" value={b.previously_paid} />
                {order.billed ? <Amount label="Collected at billing" value={b.collected_at_billing} /> : null}
                <Amount label="Amount due" value={b.amount_due} strong tone="text-lg" />
              </div>

              {order.billed ? (
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-green-700">Billed{order.billed_by ? ` by ${order.billed_by}` : ""}. Remaining balance {money(b.amount_due)}.</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={btnPrimary} onClick={() => void printOrderInvoice(order.id, "browser", !done)}><Printer size={14} /> Print invoice</button>
                    <button type="button" className={btnSecondary} onClick={() => void printOrderInvoice(order.id, "qz", !done)}>Invoice (QZ Tray)</button>
                    <button type="button" className={btnSecondary}
                      onClick={() => navigate(order.order_type === "delivery" || order.order_type === "pickup_delivery" ? "/laundry/delivery" : `/laundry/orders/${order.id}?tab=handover`)}>
                      {order.order_type === "delivery" || order.order_type === "pickup_delivery" ? "Go to delivery" : "Go to handover"}
                    </button>
                  </div>
                </div>
              ) : reasons.length ? (
                <p className="text-sm font-semibold text-red-600">{reasons.join(" ")}</p>
              ) : (
                <div className="space-y-2">
                  <div className="grid gap-2 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs text-slate-600">Amount collected now</label>
                      <input className={inputCls} inputMode="decimal" value={pay.amount} disabled={!canCollect}
                        onChange={(e) => setPay({ ...pay, amount: Number(e.target.value) || 0 })} />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-slate-600">Payment method</label>
                      <select className={selectCls} value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value, bankId: null })}>
                        {modes.map((m: LaundryAny) => <option key={m.code} value={m.code}>{m.label}</option>)}
                      </select>
                    </div>
                    {needsBank ? (
                      <div>
                        <label className="mb-1 block text-xs text-slate-600">Bank account</label>
                        <select className={selectCls} value={pay.bankId ?? ""} onChange={(e) => setPay({ ...pay, bankId: e.target.value ? Number(e.target.value) : null })}>
                          <option value="">Choose bank</option>
                          {(boot?.payment?.banks || []).map((bk: LaundryAny) => <option key={bk.id} value={bk.id}>{bk.name}</option>)}
                        </select>
                      </div>
                    ) : null}
                  </div>
                  {!canCollect ? <p className="text-xs text-amber-700">You cannot collect payments (RECEIPT permission). You can bill on credit.</p> : null}
                  <div className="text-sm">Remaining balance after this: <b>{money(remaining)}</b></div>
                  {shortPay ? (
                    <label className="flex items-center gap-2 text-sm text-amber-800">
                      <input type="checkbox" checked={payLater} onChange={(e) => setPayLater(e.target.checked)} />
                      Customer pays the remaining {money(remaining)} later (kept as the customer's balance)
                    </label>
                  ) : null}
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
                    All {order.pieces_total} pieces are ready and checked
                  </label>
                  <button type="button" className={`${btnPrimary} w-full`} disabled={!canBill} onClick={() => void submit()}>
                    {busy ? "Saving…" : collect > 0 ? `COLLECT ${money(collect)} & GENERATE INVOICE` : "GENERATE INVOICE"}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </LaundryShell>
  );
}
