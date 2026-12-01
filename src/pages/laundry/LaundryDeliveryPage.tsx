// Pickup & Delivery: orders that are picked up from or delivered to the customer. The step shown
// here (pickup pending ... delivered) is separate from garment processing and from payment.
// Home delivery happens only after billing; "Delivered" uses the normal handover rules.
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import { apiErrorMessage } from "../../utils/apiError";
import { laundryApi, newRequestKey, type LaundryAny } from "../../services/laundry/laundryService";
import { Empty, LaundryShell, PaymentBadge, btnPrimary, btnSecondary, tdCls, thCls } from "./LaundryCommon";
import { money, narrow } from "./laundryFormat";

export const STAGE_LABEL: Record<string, string> = {
  PICKUP_PENDING: "Pickup pending", PICKED_UP: "Picked up", AT_STORE: "At store", PROCESSING: "Processing",
  READY: "Ready for pickup", READY_FOR_DELIVERY: "Ready for delivery", OUT_FOR_DELIVERY: "Out for delivery", DELIVERED: "Delivered",
};

const TABS: [string, string][] = [
  ["pickup", "Pickups"], ["store", "At store / processing"], ["ready", "Ready"], ["out", "Out for delivery"], ["delivered", "Delivered"],
];

const isDelivery = (o: LaundryAny) => o.order_type === "delivery" || o.order_type === "pickup_delivery";

export default function LaundryDeliveryPage() {
  const [tab, setTab] = useState("pickup");
  const [rows, setRows] = useState<LaundryAny[]>([]);
  const [staff, setStaff] = useState<LaundryAny[]>([]);
  const [boot, setBoot] = useState<LaundryAny>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [driver, setDriver] = useState<Record<number, number | "">>({});
  const [collect, setCollect] = useState<Record<number, { amount: number; method: string; bankId: number | null }>>({});

  const load = useCallback(() => {
    laundryApi.orders({ trip: tab, limit: 200, include_cancelled: false })
      .then((data: LaundryAny) => setRows(data?.items || []))
      .catch((error) => toast.error(apiErrorMessage(error, "Could not load orders.")));
  }, [tab]);
  useEffect(load, [load]);
  useEffect(() => {
    laundryApi.staff().then((d: LaundryAny) => setStaff(d || [])).catch(() => setStaff([]));
    laundryApi.bootstrap().then(setBoot).catch(() => setBoot(null));
  }, []);

  const act = async (o: LaundryAny, action: string, extra: LaundryAny = {}) => {
    setBusy(o.id);
    try {
      await laundryApi.logistics(o.id, { action, version: o.version, ...extra });
      toast.success(STAGE_LABEL[{ picked_up: "PICKED_UP", at_store: "AT_STORE", out_for_delivery: "OUT_FOR_DELIVERY", delivered: "DELIVERED" }[action] as string] || "Saved");
      load();
    } catch (error) {
      toast.error(apiErrorMessage(error, "The action failed."));
    } finally {
      setBusy(null);
    }
  };
  const modes = boot?.payment?.modes || [{ code: "CASH", label: "Cash", needs_bank: false }];

  return (
    <LaundryShell title="Pickup & Delivery" subtitle="Door pickups and home deliveries. Garment and payment status are tracked separately.">
      <div className="mb-3 flex flex-wrap gap-2">
        {TABS.map(([key, label]) => (
          <button key={key} type="button" className={key === tab ? btnPrimary : btnSecondary} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>
      {rows.length ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[900px]">
            <thead><tr>{["Token / Order", "Customer", "Type", "Address", "When", "Staff", "Step", "Payment", ""].map((h) => <th key={h} className={thCls}>{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((o) => {
                const t = o.trip || {};
                const pay = collect[o.id] || { amount: Number(o.balance || 0), method: "CASH", bankId: null };
                const needsBank = modes.find((m: LaundryAny) => m.code === pay.method)?.needs_bank;
                return (
                  <tr key={o.id}>
                    <td className={tdCls}><Link className="font-semibold text-[#0146AD]" to={`/laundry/orders/${o.id}`}>{o.token_display || o.order_no}</Link>
                      <div className="text-[11px] text-slate-500">{o.order_no}</div></td>
                    <td className={tdCls}>{o.customer_name}<div className="text-[11px] text-slate-500">{o.customer_mobile}</div></td>
                    <td className={tdCls}>{{ pickup: "Pickup", delivery: "Delivery", pickup_delivery: "Pickup & delivery" }[o.order_type as string] || o.order_type}</td>
                    <td className={`${tdCls} max-w-[220px] whitespace-normal`}>{t.address || "-"}</td>
                    <td className={tdCls}>
                      {t.pickup_date ? <div>Pickup {t.pickup_date} {t.pickup_slot || ""}</div> : null}
                      {t.delivery_date || t.delivery_slot ? <div>Delivery {t.delivery_date || ""} {t.delivery_slot || ""}</div> : null}
                    </td>
                    <td className={tdCls}>{t.staff || "-"}</td>
                    <td className={tdCls}><span className="whitespace-nowrap rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-[#102c57]">{STAGE_LABEL[o.delivery_stage] || o.delivery_stage || "-"}</span></td>
                    <td className={tdCls}><PaymentBadge status={o.payment_status} /><div className="text-[11px] text-slate-500">Due {money(o.balance)}</div></td>
                    <td className={tdCls}>
                      <div className="flex flex-wrap items-center gap-1">
                        {o.logistics_status === "PICKUP_PENDING" ? (
                          <button type="button" className={btnSecondary} disabled={busy === o.id} onClick={() => void act(o, "picked_up")}>Picked up</button>
                        ) : null}
                        {o.logistics_status === "PICKUP_PENDING" || o.logistics_status === "PICKED_UP" ? (
                          <button type="button" className={btnSecondary} disabled={busy === o.id} onClick={() => void act(o, "at_store")}>At store</button>
                        ) : null}
                        {isDelivery(o) && o.status === "READY" && o.logistics_status !== "OUT_FOR_DELIVERY" ? (
                          o.billed ? (
                            <>
                              <select className={`${narrow(selectCls)} h-9 w-32`} aria-label="Delivery staff" value={driver[o.id] ?? t.delivery_staff_id ?? ""}
                                onChange={(e) => setDriver({ ...driver, [o.id]: e.target.value ? Number(e.target.value) : "" })}>
                                <option value="">Staff</option>
                                {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                              </select>
                              <button type="button" className={btnPrimary} disabled={busy === o.id}
                                onClick={() => void act(o, "out_for_delivery", { staff_id: (driver[o.id] ?? t.delivery_staff_id) || null })}>Out for delivery</button>
                            </>
                          ) : <Link className={btnSecondary} to={`/laundry/billing?order=${o.id}`}>Bill first</Link>
                        ) : null}
                        {o.logistics_status === "OUT_FOR_DELIVERY" ? (
                          <>
                            {Number(o.balance) > 0 ? (
                              <>
                                <input className={`${narrow(inputCls)} h-9 w-24`} aria-label="Collect" inputMode="decimal" value={pay.amount}
                                  onChange={(e) => setCollect({ ...collect, [o.id]: { ...pay, amount: Number(e.target.value) || 0 } })} />
                                <select className={`${narrow(selectCls)} h-9 w-24`} aria-label="Method" value={pay.method}
                                  onChange={(e) => setCollect({ ...collect, [o.id]: { ...pay, method: e.target.value, bankId: null } })}>
                                  {modes.map((m: LaundryAny) => <option key={m.code} value={m.code}>{m.label}</option>)}
                                </select>
                                {needsBank ? (
                                  <select className={`${narrow(selectCls)} h-9 w-28`} aria-label="Bank" value={pay.bankId ?? ""}
                                    onChange={(e) => setCollect({ ...collect, [o.id]: { ...pay, bankId: e.target.value ? Number(e.target.value) : null } })}>
                                    <option value="">Bank</option>
                                    {(boot?.payment?.banks || []).map((b: LaundryAny) => <option key={b.id} value={b.id}>{b.name}</option>)}
                                  </select>
                                ) : null}
                              </>
                            ) : null}
                            <button type="button" className={btnPrimary} disabled={busy === o.id}
                              onClick={() => void act(o, "delivered", {
                                idempotency_key: newRequestKey("dlv"),
                                payment: Number(o.balance) > 0 && pay.amount > 0 ? { method: pay.method, amount: pay.amount, bank_id: pay.bankId } : null,
                              })}>Delivered</button>
                            <button type="button" className={btnSecondary} disabled={busy === o.id}
                              onClick={() => {
                                const reason = window.prompt("Why was it not delivered?") || "";
                                if (reason.trim().length >= 3) void act(o, "delivery_failed", { reason });
                              }}>Not delivered</button>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <Empty>No orders here.</Empty>}
    </LaundryShell>
  );
}
