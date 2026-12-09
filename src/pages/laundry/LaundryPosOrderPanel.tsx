// POS order panel: one clear next step per order.
//   Received -> Mark all ready -> Bill (cart, collect payment, invoice) -> Hand over.
// Below the step: items, pickup/delivery details, payments, ready message / undo ready, reprints and cancel.
import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Check, Printer, X } from "lucide-react";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import Select from "../../components/common/Select";
import { apiErrorMessage } from "../../utils/apiError";
import { useAuthStore } from "../../store/authStore";
import { hasPermission } from "../../utils/permissionAliases";
import { laundryApi, newRequestKey, type LaundryAny } from "../../services/laundry/laundryService";
import { longDate, printOrderReceipt, printTokenSlip, type PrintChannel } from "../../utils/laundryPrint";
import { printOrderInvoice } from "./laundryOrderActions";
import LaundryReadyActions from "./LaundryReadyActions";
import LaundryEditItemsDialog from "./LaundryEditItemsDialog";
import LaundryEditOrderDialog from "./LaundryEditOrderDialog";
import { connectQzQuietly, qzConnected } from "../../utils/PrintService";
import { PaymentBadge, StatusBadge, btnPrimary, btnSecondary } from "./LaundryCommon";
import { OrderTripDetails, OrderTypeBadge } from "./LaundryOrderTrip";
import LaundryPaymentBox from "./LaundryPaymentBox";
import { CancelOrderDialog, RefundVoucherPanel, ReturnDamageDialog } from "./LaundryRefundDialogs";
import { lineLabel, money, shortDateTime } from "./laundryFormat";
import { settledWithin } from "../../utils/money";

export default function LaundryPosOrderPanel({ orderId, onChanged, onClose }: { orderId: number; onChanged?: () => void; onClose?: () => void }) {
  const permissions = useAuthStore((s) => s.permissions);
  const canCollect = hasPermission(permissions, "RECEIPT");
  const canCancel = hasPermission(permissions, "LAUNDRY_CANCEL");
  const canProcess = hasPermission(permissions, "LAUNDRY_PROCESS");
  const canDeliver = hasPermission(permissions, "LAUNDRY_DELIVERY");
  const canEdit = hasPermission(permissions, "LAUNDRY_ORDER");
  const [editOpen, setEditOpen] = useState(false);
  const [itemsOpen, setItemsOpen] = useState(false);
  const [held, setHeld] = useState<number[]>([]); // ready pieces unticked at handover: they stay in the shop
  const changedRef = useRef(onChanged);
  changedRef.current = onChanged;
  const [order, setOrder] = useState<LaundryAny>(null);
  const [bill, setBill] = useState<LaundryAny>(null); // billing view; set while the bill cart is open
  const [boot, setBoot] = useState<LaundryAny>(null);
  const [cancelReason, setCancelReason] = useState<string | null>(null); // null = cancel popup closed
  const [returnOpen, setReturnOpen] = useState(false); // delivered items returned or damaged
  const [refundOpen, setRefundOpen] = useState(false); // prefilled Payment voucher for a cancelled order's refund
  const [waitingId, setWaitingId] = useState<string | null>(null); // unpaid return / compensation refund being paid
  const [busy, setBusy] = useState(false);
  const [payLater, setPayLater] = useState(false);
  const [pay, setPay] = useState({ method: "CASH", amount: 0, bankId: null as number | null });
  const [key, setKey] = useState(newRequestKey("pos"));
  const [staff, setStaff] = useState<LaundryAny[]>([]);
  const [driver, setDriver] = useState<number | "">("");
  const [failReason, setFailReason] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await laundryApi.order(orderId);
      setOrder(data);
      return data;
    } catch (error) {
      toast.error(apiErrorMessage(error, "Order not found."));
      return null;
    }
  }, [orderId]);

  useEffect(() => {
    setOrder(null); setBill(null); setCancelReason(null); setRefundOpen(false); setWaitingId(null); setReturnOpen(false); setPayLater(false); setEditOpen(false); setHeld([]);
    void load();
    laundryApi.bootstrap().then((data: LaundryAny) => {
      setBoot(data);
      if (data?.settings?.tag_print_mode === "receipt_printer") void connectQzQuietly();
    }).catch(() => setBoot(null));
    laundryApi.staff().then((d: LaundryAny) => setStaff(d || [])).catch(() => setStaff([]));
  }, [load]);

  // Default the handover payment to the balance still owed (never a stale amount from a previous step).
  useEffect(() => {
    if (order) setPay((p) => ({ ...p, amount: Number(order.balance || 0) }));
  }, [order?.balance, order?.billed, order?.status, order?.pieces_delivered]); // eslint-disable-line react-hooks/exhaustive-deps

  // A request that got no answer may have been saved: its key is kept, so pressing again cannot take money twice.
  const answered = (error: unknown) => !!(error as { response?: unknown } | null)?.response;

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(ok);
      setKey(newRequestKey("pos"));
      await load();
      changedRef.current?.();
      return true;
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save."));
      if (answered(error)) setKey(newRequestKey("pos"));
      // Part of the step may be saved (money taken, order changed elsewhere): show how the order stands now.
      await load();
      changedRef.current?.();
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (!order) return <div className="p-4 text-sm text-slate-500">Loading…</div>;

  const modes = boot?.payment?.modes || [{ code: "CASH", label: "Cash", needs_bank: false }];
  const needsBank = modes.find((m: LaundryAny) => m.code === pay.method)?.needs_bank;
  const delivery = order.order_type === "delivery" || order.order_type === "pickup_delivery";
  const doorPickup = order.order_type === "pickup" || order.order_type === "pickup_delivery";
  const ls: string | null = order.logistics_status || null;
  const pieceList: LaundryAny[] = order.pieces || [];
  // Pieces still being worked on; handed-over and returned pieces no longer wait for anything.
  const waiting = pieceList.length ? pieceList.filter((p) => p.status === "RECEIVED").length
    : Math.max(order.pieces_total - order.pieces_ready - (order.pieces_delivered || 0), 0);
  const allReady = order.pieces_total > 0 && waiting === 0;
  // Without "bill before handover", a part handover leaves an order that can no longer go through Billing.
  const billFirst = boot?.settings?.billing_before_handover !== false;
  const handedUnbilled = !order.billed && !billFirst && (order.pieces_delivered || 0) > 0;
  // The pending action decides the current step. Door pickup adds steps in front, home delivery behind.
  let stage: "cancelled" | "done" | "pickup" | "atstore" | "ready" | "bill" | "out" | "deliver" | "handover";
  if (order.is_cancelled) stage = "cancelled";
  else if (order.status === "DELIVERED") stage = "done";
  else if (doorPickup && ls === "PICKUP_PENDING") stage = "pickup";
  else if (doorPickup && ls === "PICKED_UP") stage = "atstore";
  else if (!allReady) stage = "ready";
  else if (!order.billed && !handedUnbilled) stage = "bill";
  else if (delivery) stage = ls === "OUT_FOR_DELIVERY" ? "deliver" : "out";
  else stage = "handover";
  const STEP_OF: Record<string, string> = { pickup: "Picked up", atstore: "At store", ready: "Ready", bill: "Billed", out: "Out for delivery", deliver: "Delivered", handover: "Handed over" };
  const steps = [...(doorPickup ? ["Picked up", "At store"] : []), "Ready", "Billed", ...(delivery ? ["Out for delivery", "Delivered"] : ["Handed over"])];
  const finished = stage === "done";
  const current = finished ? steps.length : steps.indexOf(STEP_OF[stage] || "");
  const readyPieces = pieceList.filter((p) => p.status === "READY");
  const readyIds: number[] = readyPieces.map((p) => p.id);
  const handIds = readyIds.filter((id) => !held.includes(id));
  const balance = Number(order.balance || 0);

  const openBill = async () => {
    try {
      const view = await laundryApi.billingView(orderId);
      setBill(view);
      setPayLater(false);
      setPay((p) => ({ ...p, amount: canCollect ? Number(view?.billing?.amount_due || 0) : 0 }));
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not open billing."));
    }
  };

  // ---- Bill cart --------------------------------------------------------------------------
  const b = bill?.billing;
  const due = Number(b?.amount_due || 0);
  const collect = canCollect ? Math.min(Math.max(Number(pay.amount) || 0, 0), due) : 0;
  const remaining = Math.max(due - collect, 0);
  const shortPay = remaining > settledWithin();
  const reasons: string[] = b?.reasons || [];
  const canBill = !!bill && !bill.billed && !reasons.length && !busy && (!shortPay || payLater)
    && (collect <= 0 || !needsBank || !!pay.bankId);

  const submitBill = async () => {
    setBusy(true);
    try {
      const result = await laundryApi.bill(orderId, {
        idempotency_key: key, version: bill.version, confirm_ready: true, allow_balance: shortPay && payLater,
        payment: collect > 0 ? { method: pay.method, amount: collect, bank_id: pay.bankId } : null,
      });
      toast.success(result.replay ? "Already billed." : "Billed");
      setBill(null);
      setKey(newRequestKey("pos"));
      await load();
      changedRef.current?.();
      void printOrderInvoice(orderId, qzConnected() ? "qz" : "browser", false);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Billing failed."));
      if (answered(error)) setKey(newRequestKey("pos"));
      const now = await load();
      changedRef.current?.();
      setBill(!now || now.billed || now.is_cancelled ? null : await laundryApi.billingView(orderId).catch(() => null));
    } finally {
      setBusy(false);
    }
  };

  const header = (
    <div className="mb-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-2xl font-bold leading-tight text-[#102c57]">{order.token_display ? `Token ${order.token_display}` : order.order_no}</div>
          <div className="text-sm text-slate-700">{order.customer_name}{order.customer_mobile ? ` · ${order.customer_mobile}` : ""}</div>
          <div className="text-xs text-slate-500">{order.order_no} · {longDate(order.token_date)} · {order.pieces_total} pieces</div>
        </div>
        {onClose ? (
          <button type="button" aria-label="Close order" title="Close"
            className="rounded border border-slate-200 p-1.5 text-slate-500 hover:border-slate-400 hover:text-[#102c57]" onClick={onClose}><X size={16} /></button>
        ) : null}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <StatusBadge status={order.status} />
        <PaymentBadge status={order.payment_status} />
        <OrderTypeBadge order={order} />
      </div>
    </div>
  );

  const stepsBar = stage !== "cancelled" ? (
    <ol className="mb-4 flex items-center gap-1 text-xs" aria-label="Order progress">
      {steps.map((label, i) => {
        const done = i < current;
        const isCurrent = i === current;
        return (
          <li key={label} className="flex flex-1 items-center gap-1">
            <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${done ? "bg-green-600 text-white" : isCurrent ? "bg-[#0146AD] text-white" : "bg-slate-200 text-slate-500"}`}>
              {done ? <Check size={12} /> : i + 1}
            </span>
            <span className={isCurrent ? "font-semibold text-[#102c57]" : "text-slate-500"}>{label}</span>
            {i < steps.length - 1 ? <span className="h-px flex-1 bg-slate-200" /> : null}
          </li>
        );
      })}
    </ol>
  ) : null;

  const printSlip = async (kind: "receipt" | "bag", channel: PrintChannel) => {
    try {
      const payload = await laundryApi.printPayload(orderId, "receipt");
      const ok = kind === "receipt" ? await printOrderReceipt(payload, channel, true) : await printTokenSlip(payload, channel, true);
      await laundryApi.printEvent(orderId, { kind: kind === "bag" && order.token_mode === "single" ? "tags" : "slip",
        result: ok ? (channel === "qz" ? "printed" : "browser") : "failed", reprint: true });
      if (!ok) toast.error("Printing failed. Try again.");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not load the print data."));
    }
  };

  const refundPanel = refundOpen && order?.is_cancelled && order.refunded && !order.refunded.voucher_no ? (
    <RefundVoucherPanel order={order} payment={boot?.payment}
      onClose={() => setRefundOpen(false)} onDone={() => { setRefundOpen(false); void load(); changedRef.current?.(); }} />
  ) : null;

  const waitingRefunds: LaundryAny[] = order?.refunds_waiting || [];
  const payingRefund = waitingRefunds.find((w) => w.id === waitingId);
  const waitingPanel = payingRefund ? (
    <RefundVoucherPanel order={order} payment={boot?.payment} waiting={payingRefund as { id: string; kind: string; amount: number }}
      onClose={() => setWaitingId(null)} onDone={() => { setWaitingId(null); void load(); changedRef.current?.(); }} />
  ) : null;

  const returnForm = returnOpen && !order?.is_cancelled ? (
    <ReturnDamageDialog order={order} payment={boot?.payment} canRefund={!!boot?.can_refund}
      onClose={() => setReturnOpen(false)}
      onDone={() => { setReturnOpen(false); void load(); changedRef.current?.(); }} />
  ) : null;

  const cancelForm = cancelReason !== null ? (
    <CancelOrderDialog order={order} payment={boot?.payment} canRefund={!!boot?.can_refund}
      onClose={() => setCancelReason(null)}
      onDone={() => { setCancelReason(null); void load(); changedRef.current?.(); }} />
  ) : null;

  // Money actually received: a return or compensation can clear part of the bill without any being paid.
  const paidSoFar = Number(order.invoice?.paid ?? Math.max(Number(order.grand_total || 0) - balance, 0));
  const writtenOff = Number(order.invoice?.written_off || 0);

  const sectionTitle = "mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500";
  const payments: LaundryAny[] = order.payments || [];
  const info = (
    <div className="mt-4 space-y-3 border-t border-slate-200 pt-3">
      {order.order_type && order.order_type !== "walk_in" ? (
        <div><div className={sectionTitle}>Pickup &amp; delivery</div><OrderTripDetails order={order} /></div>
      ) : null}
      <div>
        <div className={sectionTitle}>Items</div>
        <div className="rounded border border-slate-200">
          {(order.lines || []).map((l: LaundryAny) => (
            <div key={l.id} className="flex justify-between border-b border-slate-100 px-2 py-1 text-sm"><span>{lineLabel(l)}</span><span>{money(l.amount)}</span></div>
          ))}
          {(order.addons || []).map((a: LaundryAny) => (
            <div key={a.id} className="flex justify-between border-b border-slate-100 px-2 py-1 text-sm"><span>+ {a.name} × {Number(a.qty)}</span><span>{money(a.amount)}</span></div>
          ))}
          <div className="grid grid-cols-3 text-center text-xs">
            <div className="p-1.5"><div className="text-slate-500">Total</div><div className="font-semibold">{money(order.grand_total)}</div></div>
            <div className="border-x border-slate-100 p-1.5"><div className="text-slate-500">Paid</div><div className="font-semibold">{money(order.is_cancelled ? 0 : paidSoFar)}</div></div>
            <div className="p-1.5"><div className="text-slate-500">Balance</div><div className={`font-semibold ${balance > settledWithin() ? "text-red-600" : ""}`}>{money(balance)}</div></div>
          </div>
        </div>
        <div className="mt-1 text-xs text-slate-500">
          Received {shortDateTime(order.received_at)}{order.promised_at ? ` · Due ${shortDateTime(order.promised_at)}` : ""}{order.created_by ? ` · by ${order.created_by}` : ""}
        </div>
        {order.notes ? <div className="mt-1 text-sm text-slate-600">Note: {order.notes}</div> : null}
      </div>
      {payments.length ? (
        <div>
          <div className={sectionTitle}>Payments</div>
          {payments.map((p: LaundryAny, i: number) => (
            <div key={`${p.ref_type}-${p.ref_id}-${i}`} className="flex justify-between border-b border-slate-100 py-1 text-sm">
              <span className={p.cancelled ? "text-slate-400 line-through" : ""}>{shortDateTime(p.at_local)} · {p.method}{p.receipt_no ? ` · ${p.receipt_no}` : ""}</span>
              <span className={p.cancelled ? "text-slate-400 line-through" : "font-semibold"}>{money(p.amount)}</span>
            </div>
          ))}
        </div>
      ) : null}
      <div>
        <div className={sectionTitle}>Print</div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btnSecondary} onClick={() => void printSlip("bag", "browser")}><Printer size={14} /> Bag copy</button>
          <button type="button" className={btnSecondary} onClick={() => void printSlip("receipt", "browser")}><Printer size={14} /> Receipt</button>
          {order.billed ? <button type="button" className={btnSecondary} onClick={() => void printOrderInvoice(orderId, "browser", true)}><Printer size={14} /> Invoice</button> : null}
        </div>
      </div>
      {waitingRefunds.map((w) => (
        <div key={w.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-amber-200 bg-amber-50 p-2 text-sm text-amber-800">
          <span><span className="font-semibold">{money(w.amount)}</span> {w.kind === "return" ? "return" : "compensation"} refund not paid yet.{boot?.can_refund && canEdit ? "" : " Paying it needs the Order and Payment permissions."}</span>
          {boot?.can_refund && canEdit ? <button type="button" className={btnPrimary} onClick={() => setWaitingId(w.id)}>Pay refund</button> : null}
        </div>
      ))}
      {!order.is_cancelled && order.status !== "DELIVERED" && canEdit ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btnSecondary} onClick={() => setEditOpen(true)}>Edit order</button>
          {canCancel && boot && !order.items_locked ? <button type="button" className={btnSecondary} onClick={() => setItemsOpen(true)}>Change items</button> : null}
        </div>
      ) : null}
      {!order.is_cancelled ? (
        <LaundryReadyActions order={order} canUndo={canProcess && ls !== "OUT_FOR_DELIVERY"} busy={busy}
          onUndo={(ids, reason) => run(() => laundryApi.unready(orderId, ids, reason, order.version), "Moved back to In process")} />
      ) : null}
      {!order.is_cancelled && order.pieces_delivered === 0 && !Number(order.compensated || 0) && !Number(order.returned_amount || 0) && canCancel ? (
        <button type="button" className="text-sm font-medium text-red-600 hover:underline"
          onClick={() => setCancelReason("")}>Cancel this order</button>
      ) : null}
      {!order.is_cancelled && order.pieces_delivered > 0 && canCancel && canEdit ? (
        <button type="button" className="text-sm font-medium text-red-600 hover:underline"
          onClick={() => setReturnOpen(true)}>Return / damage</button>
      ) : null}
      {!order.is_cancelled && Number(order.returned_pieces || 0) > 0 ? (
        <p className="text-sm text-slate-600">
          Returned: <span className="font-semibold">{order.returned_pieces} piece(s)</span> · {money(order.returned_amount)} credited.{" "}
          Net after returns: <span className="font-semibold">{money(Math.max(Number(order.grand_total || 0) - Number(order.returned_amount || 0), 0))}</span>
        </p>
      ) : null}
      {Number(order.compensated || 0) - Number(order.returned_amount || 0) > settledWithin() ? (
        <p className="text-sm text-slate-600">Compensation given: <span className="font-semibold">{money(Number(order.compensated || 0) - Number(order.returned_amount || 0))}</span></p>
      ) : null}
      {!order.is_cancelled && writtenOff > settledWithin() ? (
        <p className="text-sm text-slate-600">Unpaid amount cleared by return / compensation: <span className="font-semibold">{money(writtenOff)}</span></p>
      ) : null}
      {order.is_cancelled ? (
        <p className="text-sm text-slate-600">
          Cancelled{order.cancel_reason ? `: ${order.cancel_reason}` : ""}.{" "}
          {order.refunded ? (order.refunded.voucher_no ? <span className="font-semibold text-green-700">{money(order.refunded.amount)} refunded by {order.refunded.method} ({order.refunded.voucher_no}). </span> : <span className="font-semibold text-amber-700">{money(order.refunded.amount)} to refund by {order.refunded.method}. </span>) : null}
          {order.refunded && !order.refunded.voucher_no && boot?.can_refund ? (
            <button type="button" className={btnPrimary} onClick={() => setRefundOpen(true)}>Refund now</button>
          ) : null}
          {Number(order.credit_kept) > settledWithin() ? <span className="font-semibold text-green-700">{money(order.credit_kept)} kept as customer credit.</span> : null}
        </p>
      ) : null}
    </div>
  );

  // Bill cart open.
  if (bill) {
    return (
      <div>
        {header}{stepsBar}
        <div className="mb-2 max-h-56 overflow-y-auto rounded border border-slate-100">
          {(bill.lines || []).map((l: LaundryAny) => (
            <div key={l.id} className="flex justify-between border-b border-slate-100 px-2 py-1 text-sm"><span>{lineLabel(l)}</span><span>{money(l.amount)}</span></div>
          ))}
          {(bill.addons || []).map((a: LaundryAny) => (
            <div key={a.id} className="flex justify-between border-b border-slate-100 px-2 py-1 text-sm"><span>+ {a.name} × {Number(a.qty)}</span><span>{money(a.amount)}</span></div>
          ))}
        </div>
        {b.discount ? <div className="mb-2 flex justify-between text-sm text-green-700"><span>Discount{b.offer_name ? ` (${b.offer_name})` : ""}</span><span>-{money(b.discount)}</span></div> : null}
        {reasons.length ? <p className="mb-2 text-sm font-semibold text-red-600">{reasons.join(" ")}</p> : (
          <div className="space-y-2">
            <LaundryPaymentBox total={Number(b.order_total)} paid={Number(b.advance_paid) + Number(b.previously_paid)} due={due}
              value={pay} onChange={setPay} modes={modes} banks={boot?.payment?.banks || []} amountLocked={!canCollect} />
            {shortPay ? (
              <label className="flex items-center gap-2 text-sm text-amber-800">
                <input type="checkbox" checked={payLater} onChange={(e) => setPayLater(e.target.checked)} />
                Customer pays remaining {money(remaining)} later
              </label>
            ) : null}
            <button type="button" className={`${btnPrimary} h-11 w-full text-base`} disabled={!canBill} onClick={() => void submitBill()}>
              {busy ? "Saving…" : collect > 0 ? `Collect ${money(collect)} & Print Invoice` : "Generate Invoice"}
            </button>
            <button type="button" className={`${btnSecondary} w-full`} onClick={() => setBill(null)}>Back</button>
          </div>
        )}
      </div>
    );
  }

  // Normal view: one next step.
  const act = (name: string, extra: LaundryAny, ok: string) =>
    run(() => laundryApi.logistics(orderId, { action: name, version: order.version, ...extra }), ok);
  const collectNow = canCollect && balance > settledWithin() ? Math.min(Math.max(Number(pay.amount) || 0, 0), balance) : 0;
  const grand = Number(order.grand_total || 0);
  const collectBox = balance <= settledWithin() ? null : canCollect ? (
    <LaundryPaymentBox total={grand} paid={Math.max(grand - balance, 0)} paidLabel={writtenOff > settledWithin() ? "Paid / cleared" : "Already paid"}
      due={balance} dueLabel="Balance to collect" value={pay} onChange={setPay} modes={modes} banks={boot?.payment?.banks || []} />
  ) : (
    <p className="rounded border border-amber-200 bg-amber-50 p-2 text-sm text-amber-800">Balance {money(balance)}. Collecting it needs the Receipt permission.</p>
  );
  const bankMissing = needsBank && collectNow > 0 && !pay.bankId;
  const big = `${btnPrimary} h-12 w-full text-base`;

  // Counter handover: every ready piece is ticked; untick the ones that stay in the shop.
  const handoverBox = (
    <>
      {readyPieces.length > 1 ? (
        <div>
          <div className="mb-1 text-xs font-medium text-slate-600">Pieces to hand over</div>
          <div className="max-h-40 space-y-1 overflow-y-auto rounded border border-slate-200 p-2">
            {readyPieces.map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={!held.includes(p.id)}
                  onChange={(e) => setHeld((cur) => (e.target.checked ? cur.filter((i) => i !== p.id) : [...cur, p.id]))} />
                {p.garment_label || `Piece ${p.piece_seq}`}
              </label>
            ))}
          </div>
          {handIds.length < readyIds.length && boot?.settings?.handover_requires_full_payment && balance > settledWithin()
            ? <p className="mt-1 text-xs text-amber-700">The full balance must be paid before any piece leaves.</p> : null}
        </div>
      ) : null}
      {collectBox}
      <button type="button" className={big} disabled={busy || !handIds.length || bankMissing}
        onClick={async () => {
          if (await run(() => laundryApi.handover(orderId, {
            idempotency_key: key, garment_ids: handIds, version: order.version,
            payment: collectNow > 0 ? { method: pay.method, amount: collectNow, bank_id: pay.bankId } : null,
            collected_by: "customer", collected_by_name: null, verification: order.token_no != null ? "token" : "mobile",
            override: false, override_reason: null,
          }), "Handed over")) setHeld([]);
        }}>
        Hand over {handIds.length} {handIds.length === 1 ? "piece" : "pieces"}
      </button>
    </>
  );

  const needs = (permission: string) => (
    <p className="rounded border border-slate-200 bg-slate-50 p-2 text-sm text-slate-600">The next step needs the Laundry {permission} permission.</p>
  );
  let action: React.ReactNode;
  if (stage === "cancelled") {
    action = <p className="text-sm font-semibold text-red-600">This order is cancelled.</p>;
  } else if (stage === "done") {
    action = balance <= settledWithin() ? <p className="text-sm font-semibold text-green-700">Delivered. Nothing more to do.</p> : (
      <div className="space-y-2">
        <p className="text-sm font-semibold text-amber-700">Delivered. {money(balance)} still to collect.</p>
        {collectBox}
        {canCollect ? (
          <button type="button" className={big} disabled={busy || bankMissing || collectNow <= 0}
            onClick={() => void run(() => laundryApi.payment(orderId, {
              idempotency_key: key, method: pay.method, amount: collectNow, bank_id: pay.bankId,
            }), "Payment saved")}>
            Collect {money(collectNow)}
          </button>
        ) : null}
      </div>
    );
  } else if (stage !== "ready" && !canDeliver) {
    action = needs("Delivery");
  } else if (stage === "pickup") {
    action = <button type="button" className={big} disabled={busy} onClick={() => void act("picked_up", {}, "Picked up")}>Mark picked up from customer</button>;
  } else if (stage === "atstore") {
    action = <button type="button" className={big} disabled={busy} onClick={() => void act("at_store", {}, "Received at store")}>Received at store</button>;
  } else if (stage === "ready") {
    // Some pieces can leave early once the order is billed, or any time when billing before handover is off.
    const early = canDeliver && !delivery && readyIds.length > 0 && (order.billed || !billFirst);
    action = (
      <div className="space-y-3">
        {canProcess ? (
          <button type="button" className={big} disabled={busy}
            onClick={() => void run(() => laundryApi.ready(orderId, "all", order.version), "All pieces ready")}>
            Mark all ready ({waiting} {waiting === 1 ? "piece" : "pieces"})
          </button>
        ) : needs("Process")}
        {early ? <div className="space-y-2 border-t border-slate-200 pt-3">{handoverBox}</div> : null}
      </div>
    );
  } else if (stage === "bill") {
    action = <button type="button" className={big} disabled={busy || !order.billable} onClick={() => void openBill()}>Bill · {money(balance)}</button>;
  } else if (stage === "out") {
    action = (
      <div className="space-y-2">
        <div><label className="mb-1 block text-xs text-slate-600">Delivery staff</label>
          <Select className={selectCls} aria-label="Delivery staff" value={driver === "" ? String(order.delivery?.delivery_staff_id ?? "") : String(driver)}
            onChange={(e) => setDriver(e.target.value ? Number(e.target.value) : "")}>
            <option value="">Choose staff</option>
            {staff.map((st) => <option key={st.id} value={st.id}>{st.name}</option>)}
          </Select></div>
        <button type="button" className={big} disabled={busy}
          onClick={() => void act("out_for_delivery", { staff_id: (driver === "" ? order.delivery?.delivery_staff_id : driver) || null }, "Out for delivery")}>Send out for delivery</button>
      </div>
    );
  } else if (stage === "deliver") {
    action = (
      <div className="space-y-2">
        {collectBox}
        <button type="button" className={big} disabled={busy || bankMissing}
          onClick={() => void act("delivered", {
            idempotency_key: key,
            payment: collectNow > 0 ? { method: pay.method, amount: collectNow, bank_id: pay.bankId } : null,
          }, "Delivered")}>
          {collectNow > 0 ? `Delivered · collect ${money(collectNow)}` : "Delivered"}
        </button>
        {failReason === null ? (
          <button type="button" className={`${btnSecondary} w-full`} onClick={() => setFailReason("")}>Not delivered</button>
        ) : (
          <div className="flex gap-2">
            <input className={`${inputCls} flex-1`} aria-label="Why not delivered" placeholder="Why was it not delivered?" value={failReason} onChange={(e) => setFailReason(e.target.value)} />
            <button type="button" className={btnSecondary} disabled={busy || failReason.trim().length < 3}
              onClick={async () => { if (await act("delivery_failed", { reason: failReason }, "Marked not delivered")) setFailReason(null); }}>Save</button>
          </div>
        )}
      </div>
    );
  } else {
    action = <div className="space-y-2">{handoverBox}</div>;
  }

  return (
    <div>
      {header}{stepsBar}
      {action}
      {info}
      {cancelForm}
      {returnForm}
      {refundPanel}
      {waitingPanel}
      {editOpen && !order.is_cancelled ? (
        <LaundryEditOrderDialog order={order} onClose={() => setEditOpen(false)}
          onDone={() => { setEditOpen(false); void load(); changedRef.current?.(); }} />
      ) : null}
      {itemsOpen && !order.items_locked ? (
        <LaundryEditItemsDialog order={order} boot={boot} onClose={() => setItemsOpen(false)}
          onDone={() => { setItemsOpen(false); void load(); changedRef.current?.(); }} />
      ) : null}
    </div>
  );
}
