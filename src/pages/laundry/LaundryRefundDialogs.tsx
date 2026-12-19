// Money going back to a customer: the cancel-order dialog (refund by Payment, or keep as customer credit)
// and the "refund credit" dialog. Refunds are Payment vouchers in the method staff pick.
import { useState } from "react";
import toast from "react-hot-toast";
import { X } from "lucide-react";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import Select from "../../components/common/Select";
import DecimalInput from "../../components/common/DecimalInput";
import { todayLocalDate } from "../../utils/localDate";
import { apiErrorMessage } from "../../utils/apiError";
import { laundryApi, newRequestKey, type LaundryAny } from "../../services/laundry/laundryService";
import { btnDanger, btnPrimary, btnSecondary } from "./LaundryCommon";
import { money } from "./laundryFormat";
import { currencyDecimals, moneyStep, roundNearest, settledWithin } from "../../utils/money";

type Method = { method: string; bankId: number | null };

// Cash / Bank (Primary bank first) / payment-mode ledgers, the same list the payment box shows.
function MethodPicker({ payment, value, onChange, label }: {
  payment: LaundryAny; value: Method; onChange: (next: Method) => void; label: string;
}) {
  const modes: LaundryAny[] = payment?.modes || [{ code: "CASH", label: "Cash", needs_bank: false }];
  const banks: LaundryAny[] = payment?.banks || [];
  const pick = (code: string) => {
    const needsBank = modes.find((m) => m.code === code)?.needs_bank;
    const primary = banks.find((b) => b.is_primary) ?? (banks.length === 1 ? banks[0] : null);
    onChange({ method: code, bankId: needsBank ? primary?.id ?? null : null });
  };
  const needsBank = modes.find((m) => m.code === value.method)?.needs_bank;
  return (
    <div>
      <div className="mb-1 text-xs font-medium text-slate-600">{label}</div>
      <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={label}>
        {modes.map((m) => (
          <button key={m.code} type="button" role="radio" aria-checked={value.method === m.code}
            className={`h-8 rounded border px-3 text-sm font-semibold ${value.method === m.code ? "border-[#102c57] bg-[#102c57] text-white" : "border-slate-300 bg-white text-[#102c57] hover:border-[#0146AD]"}`}
            onClick={() => pick(m.code)}>{m.label}</button>
        ))}
      </div>
      {needsBank ? (
        <Select className={`${selectCls} mt-1`} aria-label="Bank account" value={value.bankId ?? ""}
          onChange={(e) => onChange({ ...value, bankId: e.target.value ? Number(e.target.value) : null })}>
          <option value="">Choose bank account</option>
          {banks.map((b) => <option key={b.id} value={b.id}>{b.name}{b.is_primary ? " (Primary)" : ""}</option>)}
        </Select>
      ) : null}
    </div>
  );
}

const shell = (title: string, onClose: () => void, body: React.ReactNode) => (
  <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 p-3" role="dialog" aria-label={title}>
    <div className="w-full max-w-md rounded-lg bg-white p-4 shadow-xl">
      <div className="mb-3 flex items-start justify-between">
        <div className="text-base font-bold text-[#102c57]">{title}</div>
        <button type="button" aria-label="Close" className="rounded p-1 text-slate-500 hover:bg-slate-100" onClick={onClose}><X size={16} /></button>
      </div>
      {body}
    </div>
  </div>
);

/** Payment voucher for the refund of a cancelled order, prefilled: customer debited, cash / bank / mode credited.
 *  The amount is fixed by the cancellation; staff pick the mode, bank, date and narration. */
export function RefundVoucherPanel({ order, payment, waiting, onDone, onClose }: {
  order: LaundryAny; payment: LaundryAny; onDone: (voucherNo?: string) => void; onClose: () => void;
  /** An unpaid return or compensation refund; without it this pays the refund of the cancelled order. */
  waiting?: { id: string; kind: string; amount: number };
}) {
  const amount = Number((waiting ?? order.refunded)?.amount || 0);
  const modes: LaundryAny[] = payment?.modes || [{ code: "CASH", label: "Cash", needs_bank: false }];
  const banks: LaundryAny[] = payment?.banks || [];
  const startCode = String((!waiting && order.refunded?.method) || "CASH").toUpperCase();
  const [method, setMethod] = useState<Method>(() => {
    const needs = modes.find((m) => m.code === startCode)?.needs_bank;
    const primary = banks.find((b) => b.is_primary) ?? (banks.length === 1 ? banks[0] : null);
    return { method: startCode, bankId: needs ? primary?.id ?? null : null };
  });
  const [date, setDate] = useState(todayLocalDate());
  const [narration, setNarration] = useState(`Laundry ${order.order_no} ${waiting ? waiting.kind : "cancelled"}: refund`);
  const [busy, setBusy] = useState(false);
  const mode = modes.find((m) => m.code === method.method);
  const bank = banks.find((b) => b.id === method.bankId);
  const creditName = mode?.needs_bank ? (bank?.name || "Bank") : (mode?.label || method.method);
  const blocked = busy || !(amount > 0) || (!!mode?.needs_bank && !method.bankId) || !date;

  const submit = async () => {
    setBusy(true);
    try {
      const body = { method: method.method, bank_id: method.bankId, voucher_date: date, narration: narration.trim() };
      const result = waiting
        ? await laundryApi.payWaitingRefund(order.id, { ...body, refund_id: waiting.id })
        : await laundryApi.refundOrder(order.id, body);
      const voucher = result?.refund?.voucher_no;
      toast.success(`Refund paid · ${money(amount)}${voucher ? ` (${voucher})` : ""}`);
      onDone(voucher);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not pay the refund."));
    } finally {
      setBusy(false);
    }
  };

  const row = "grid grid-cols-[64px_1fr_96px] items-center gap-2 border-b border-slate-100 px-2 py-2 text-sm";
  return (
    shell("Payment Voucher · Refund", () => { if (!busy) onClose(); }, (
      <div className="space-y-4 text-sm">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="mb-1 text-xs font-medium text-slate-600">Voucher No.</div>
            <div className="h-10 rounded border border-slate-200 bg-slate-50 px-3 leading-10 text-slate-500">Auto-generated</div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="refund-voucher-date">Date</label>
            <input id="refund-voucher-date" type="date" className={`${inputCls} h-10`} value={date} max={todayLocalDate()}
              onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
        <div className="rounded border border-slate-200">
          <div className={`${row} bg-slate-50 text-xs font-semibold uppercase text-slate-500`}><span>Dr/Cr</span><span>Ledger</span><span className="text-right">Amount</span></div>
          <div className={row}><span className="font-semibold text-[#102c57]">Debit</span><span>{order.customer_name || "Customer"}</span><span className="text-right font-semibold">{money(amount)}</span></div>
          <div className={`${row} border-b-0`}><span className="font-semibold text-[#102c57]">Credit</span><span>{creditName}</span><span className="text-right font-semibold">{money(amount)}</span></div>
        </div>
        <MethodPicker payment={payment} value={method} onChange={setMethod} label="Paid by" />
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="refund-narration">Narration</label>
          <input id="refund-narration" className={`${inputCls} h-10`} maxLength={300} value={narration} onChange={(e) => setNarration(e.target.value)} />
        </div>
        <div className="flex justify-between rounded bg-blue-50 px-3 py-2 font-semibold text-[#102c57]"><span>Refund to customer</span><span>{money(amount)}</span></div>
        <p className="text-xs text-slate-500">{waiting ? `The amount was fixed when the ${waiting.kind} was recorded` : "The amount is what the customer paid on this order"}, so it cannot be changed here.</p>
        <div className="flex gap-2 pt-1">
          <button type="button" className={`${btnSecondary} flex-1`} disabled={busy} onClick={onClose}>Pay later</button>
          <button type="button" className={`${btnPrimary} flex-1`} disabled={busy || blocked} onClick={() => void submit()}>{busy ? "Paying…" : "Pay refund"}</button>
        </div>
      </div>
    ))
  );
}

/** Cancel an order. Money already paid is refunded by a Payment voucher, or kept as customer credit. */
export function CancelOrderDialog({ order, payment, canRefund, onDone, onClose }: {
  order: LaundryAny; payment: LaundryAny; canRefund: boolean; onDone: () => void; onClose: () => void;
}) {
  const live = (order.payments || []).filter((p: LaundryAny) => !p.cancelled);
  const paid = live.filter((p: LaundryAny) => p.kind !== "credit").reduce((t: number, p: LaundryAny) => t + Number(p.amount || 0), 0);
  const creditBack = live.filter((p: LaundryAny) => p.kind === "credit").reduce((t: number, p: LaundryAny) => t + Number(p.amount || 0), 0);
  const walkIn = !!order.walk_in_customer;
  const [reason, setReason] = useState("");
  const [how, setHow] = useState<"payment" | "credit">(canRefund || walkIn ? "payment" : "credit");
  const [method, setMethod] = useState<Method>({ method: "CASH", bankId: null });
  const [key] = useState(() => newRequestKey("cx"));
  const [busy, setBusy] = useState(false);
  const [refundOrder, setRefundOrder] = useState<LaundryAny | null>(null); // cancelled order whose refund voucher is open
  const hasMoney = paid > settledWithin();
  const needsBank = (payment?.modes || []).find((m: LaundryAny) => m.code === method.method)?.needs_bank;
  const blocked = hasMoney && how === "payment" && (!canRefund || (needsBank && !method.bankId));

  const submit = async () => {
    setBusy(true);
    try {
      const result = await laundryApi.cancel(order.id, reason.trim(), key, hasMoney ? how : "refund",
        hasMoney && how === "payment" ? { method: method.method, bank_id: method.bankId } : undefined,
        hasMoney && how === "payment");
      if (result?.refund_pending) {
        // Cancelled. The refund is paid next, in the prefilled Payment voucher.
        toast.success("Order cancelled · pay the refund");
        setRefundOrder(result.order);
        return;
      }
      const r = result?.refund;
      toast.success(r ? `Order cancelled · refunded ${money(r.amount)} (${r.voucher_no})`
        : hasMoney && how === "credit" ? `Order cancelled · ${money(paid)} kept as credit` : "Order cancelled");
      onDone();
    } catch (error) {
      // A 409 here means the order is cancelled but the refund or credit is unfinished: pressing again finishes it.
      toast.error(apiErrorMessage(error, "Could not cancel the order."));
    } finally {
      setBusy(false);
    }
  };

  const choice = (key_: "payment" | "credit", title: string, note: string, disabled = false) => (
    <label className={`flex cursor-pointer gap-2 rounded border p-2.5 text-sm ${how === key_ ? "border-[#0146AD] bg-blue-50" : "border-slate-200"} ${disabled ? "cursor-not-allowed opacity-50" : ""}`}>
      <input type="radio" name="cancel-money" className="mt-1" checked={how === key_} disabled={disabled} onChange={() => setHow(key_)} />
      <span><span className="block font-semibold text-[#102c57]">{title}</span><span className="text-xs text-slate-500">{note}</span></span>
    </label>
  );

  if (refundOrder) {
    return (
      <RefundVoucherPanel order={refundOrder} payment={payment} onDone={onDone}
        onClose={() => { toast("Refund not paid yet. Press Refund now on the order to pay it."); onDone(); }} />
    );
  }

  return shell(`Cancel ${order.token_display ? `Token ${order.token_display}` : order.order_no}?`, onClose, (
    <>
      <label className="mb-1 block text-xs font-medium text-slate-600">Reason *</label>
      <input className={inputCls} autoFocus aria-label="Cancel reason" placeholder="Why is it cancelled?" value={reason} onChange={(e) => setReason(e.target.value)} />
      {reason.trim().length < 3 ? <p className="mt-1 text-xs text-amber-700">Type reason</p> : null}
      {hasMoney ? (
        <div className="mt-3 space-y-2">
          <div className="text-xs font-medium text-slate-600">Customer paid {money(paid)}. What happens to it?</div>
          {choice("payment", `Refund ${money(paid)}`, canRefund ? "Pay it back now. Saved as a Payment voucher." : "Needs the Payment permission.", !canRefund)}
          {how === "payment" && canRefund ? (
            <div className="ml-6"><MethodPicker payment={payment} value={method} onChange={setMethod} label="Refund by" /></div>
          ) : null}
          {choice("credit", `Keep ${money(paid)} as customer credit`,
            walkIn ? "Not for walk-in customers." : "Stays on the customer's account for the next order.", walkIn)}
        </div>
      ) : null}
      {creditBack > settledWithin() ? <p className="mt-2 text-xs text-slate-500">{money(creditBack)} of customer credit used on this order goes back to their account.</p> : null}
      <div className="mt-4 flex gap-2">
        <button type="button" className={`${btnSecondary} flex-1`} onClick={onClose}>Keep order</button>
        <button type="button" className={`${btnDanger} flex-1`} disabled={busy || reason.trim().length < 3 || blocked} onClick={() => void submit()}>
          {busy ? "Cancelling…" : "Cancel order"}
        </button>
      </div>
    </>
  ));
}

/** Pay a customer's account credit back (Payment voucher). */
export function RefundCreditDialog({ customerId, name, credit, payment, onDone, onClose }: {
  customerId: number; name: string; credit: number; payment: LaundryAny;
  onDone: (customer: LaundryAny) => void; onClose: () => void;
}) {
  const [amount, setAmount] = useState(credit);
  const [method, setMethod] = useState<Method>({ method: "CASH", bankId: null });
  const [key] = useState(() => newRequestKey("rf"));
  const [busy, setBusy] = useState(false);
  const needsBank = (payment?.modes || []).find((m: LaundryAny) => m.code === method.method)?.needs_bank;
  const bad = !(amount > 0) || amount > credit + settledWithin() || (needsBank && !method.bankId);

  const submit = async () => {
    setBusy(true);
    try {
      const result = await laundryApi.refundCredit(customerId, { idempotency_key: key, amount, method: method.method, bank_id: method.bankId });
      toast.success(`Refunded ${money(result.amount)} (${result.voucher_no})`);
      onDone(result.customer);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not refund."));
    } finally {
      setBusy(false);
    }
  };

  return shell("Refund customer credit", onClose, (
    <div className="space-y-3">
      <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 text-sm">
        <div className="flex justify-between"><span>{name}</span><span className="font-semibold text-green-700">Credit {money(credit)}</span></div>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="refund-amount">Amount to refund</label>
        <DecimalInput id="refund-amount" className={`${inputCls} h-11 text-lg font-semibold`} value={amount} blankZero
          onValueChange={(next) => setAmount(next ?? 0)} />
        {amount > credit + settledWithin() ? <p className="mt-1 text-xs text-red-600">More than the credit ({money(credit)}).</p> : null}
      </div>
      <MethodPicker payment={payment} value={method} onChange={setMethod} label="Refund by" />
      <div className="flex gap-2">
        <button type="button" className={`${btnSecondary} flex-1`} onClick={onClose}>Cancel</button>
        <button type="button" className={`${btnPrimary} flex-1`} disabled={busy || bad} onClick={() => void submit()}>
          {busy ? "Saving…" : `Refund ${money(amount)}`}
        </button>
      </div>
    </div>
  ));
}

/** Items handed over and then brought back or found damaged: send them for a re-wash, or compensate the customer
 *  (kept as account credit, or paid back now through a Payment voucher). */
export function ReturnDamageDialog({ order, payment, canRefund, onDone, onClose }: {
  order: LaundryAny; payment: LaundryAny; canRefund: boolean; onDone: () => void; onClose: () => void;
}) {
  const delivered: LaundryAny[] = (order.pieces || []).filter((p: LaundryAny) => p.status === "DELIVERED");
  const limit = Number(order.compensation_limit ?? Math.max(Number(order.grand_total || 0) - Number(order.compensated || 0), 0));
  const [above, setAbove] = useState(false); // manager override: pay above the limit
  const [mode, setMode] = useState<"rewash" | "compensate" | "return">("rewash");
  const [ids, setIds] = useState<number[]>(delivered.length === 1 ? [delivered[0].id] : []);
  const [reason, setReason] = useState("");
  const [how, setHow] = useState<"refund" | "credit">(canRefund ? "refund" : "credit");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<Method>({ method: "CASH", bankId: null });
  const [date, setDate] = useState(todayLocalDate());
  const [key] = useState(() => newRequestKey("rt"));
  const [busy, setBusy] = useState(false);
  const num = Number(amount);
  const tickedValue = delivered.filter((p) => ids.includes(p.id)).reduce((t, p) => t + Number(p.value || 0), 0);
  const needsBank = (payment?.modes || []).find((m: LaundryAny) => m.code === method.method)?.needs_bank;
  // The unpaid balance absorbs the amount first; only the rest can be paid back or kept as credit.
  const unpaid = Number(order.balance || 0);
  const value = mode === "return" ? tickedValue : num > 0 ? num : 0;
  const cleared = Math.min(value, unpaid);
  const payable = Math.max(roundNearest(value - cleared), 0);
  const settledByBalance = value > 0 && payable <= settledWithin();
  const walkIn = !!order.walk_in_customer;
  const choose = settledByBalance ? "credit" : walkIn ? "refund" : how;
  const noRefund = choose === "refund" && (!canRefund || (!!needsBank && !method.bankId));
  const bad = reason.trim().length < 3
    || ((mode === "rewash" || mode === "return") && ids.length === 0)
    || (mode === "return" && noRefund)
    || (mode === "compensate" && (!(num > 0) || (num > limit + 0.001 && !(above && order.can_override)) || noRefund));

  const submit = async () => {
    setBusy(true);
    try {
      const result = await laundryApi.returnItems(order.id, {
        idempotency_key: key, mode: mode === "rewash" ? "rewash" : mode === "return" ? "return" : choose,
        reason: reason.trim(), garment_ids: ids,
        ...(mode === "return" ? { how: choose, voucher_date: date } : {}),
        ...(mode === "compensate" ? { amount: num, voucher_date: date, override: above && num > limit + 0.001 } : {}),
        ...((mode === "compensate" || mode === "return") && choose === "refund" ? { method: method.method, bank_id: method.bankId } : {}),
        version: order.version,
      });
      if (mode === "rewash") toast.success(`${result?.pieces ?? ids.length} piece(s) sent back for re-wash`);
      else if (mode === "return") {
        toast.success(result?.refund ? `Returned · refunded ${money(result.refund.amount)} (${result.refund.voucher_no})`
          : settledByBalance ? "Returned · taken off the unpaid balance" : "Returned · kept as customer credit");
      }
      else if (result?.refund) toast.success(`Compensation ${money(num)} saved · ${money(result.refund.amount)} paid (${result.refund.voucher_no})`);
      else if (settledByBalance) toast.success(`Compensation ${money(num)} taken off the unpaid balance (${result?.voucher})`);
      else toast.success(`Compensation ${money(num)} kept as customer credit (${result?.voucher})`);
      onDone();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save the return."));
    } finally {
      setBusy(false);
    }
  };

  const split = unpaid > settledWithin() && value > 0 ? (
    <div className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
      <div className="flex justify-between"><span>Taken off the unpaid balance of {money(unpaid)}</span><span className="font-semibold">{money(cleared)}</span></div>
      <div className="flex justify-between"><span>Owed to the customer</span><span className="font-semibold">{money(payable)}</span></div>
    </div>
  ) : null;
  const howButtons = (refundTitle: string) => (settledByBalance ? null : (
    <>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={!canRefund} className={`rounded border p-2 text-left ${choose === "refund" ? "border-[#0146AD] bg-blue-50" : "border-slate-200"} ${canRefund ? "" : "opacity-50"}`}
          onClick={() => setHow("refund")}><span className="block font-semibold text-[#102c57]">{refundTitle}</span><span className="text-xs text-slate-500">{canRefund ? "Payment voucher" : "Needs Payment permission"}</span></button>
        <button type="button" disabled={walkIn} className={`rounded border p-2 text-left ${choose === "credit" ? "border-[#0146AD] bg-blue-50" : "border-slate-200"} ${walkIn ? "opacity-50" : ""}`}
          onClick={() => setHow("credit")}><span className="block font-semibold text-[#102c57]">Keep as credit</span><span className="text-xs text-slate-500">{walkIn ? "Not for walk-in customers" : "For their next order"}</span></button>
      </div>
      {choose === "refund" ? <MethodPicker payment={payment} value={method} onChange={setMethod} label="Paid by" /> : null}
    </>
  ));

  const tab = (value: "rewash" | "compensate" | "return", text: string) => (
    <button type="button" className={`flex-1 rounded border px-3 py-2 text-sm font-semibold ${mode === value ? "border-[#0146AD] bg-blue-50 text-[#102c57]" : "border-slate-200 text-slate-600"}`}
      onClick={() => setMode(value)}>{text}</button>
  );

  return shell(`Return / damage · ${order.token_display ? `Token ${order.token_display}` : order.order_no}`, onClose, (
    <div className="space-y-3 text-sm">
      <div className="flex gap-2">{tab("rewash", "Re-wash")}{tab("return", "Full return")}{tab("compensate", "Compensate")}</div>
      {mode === "rewash" || mode === "return" ? (
        <div className="space-y-3">
          <div>
          <div className="mb-1 text-xs font-medium text-slate-600">Pieces that came back *</div>
          <div className="max-h-40 space-y-1 overflow-y-auto rounded border border-slate-200 p-2">
            {delivered.map((p) => (
              <label key={p.id} className="flex items-center gap-2">
                <input type="checkbox" checked={ids.includes(p.id)}
                  onChange={(e) => setIds((cur) => (e.target.checked ? [...cur, p.id] : cur.filter((i) => i !== p.id)))} />
                <span className="flex-1">{p.garment_label || `Piece ${p.piece_seq}`}</span>
                <span className="text-slate-500">{money(p.value || 0)}</span>
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-slate-500">{mode === "rewash" ? "They go back to In process. No money moves."
            : "The sale of these pieces is reversed by a Credit Note. They leave the order."}</p>
          {mode === "return" ? (
            <div className="mt-2 flex justify-between rounded bg-blue-50 px-3 py-2 font-semibold text-[#102c57]"><span>Return value (price with tax)</span><span>{money(tickedValue)}</span></div>
          ) : null}
          </div>
          {mode === "return" ? (
            <>
              {split}
              {howButtons("Refund now")}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="return-date2">Date</label>
                <input id="return-date2" type="date" className={`${inputCls} h-10`} value={date} max={todayLocalDate()} onChange={(e) => setDate(e.target.value)} />
              </div>
            </>
          ) : null}
        </div>
      ) : (
        <div className="space-y-3">
          <div>
            <div className="mb-1 text-xs font-medium text-slate-600">Damaged or lost pieces (tick to fill the amount)</div>
            <div className="max-h-32 space-y-1 overflow-y-auto rounded border border-slate-200 p-2">
              {delivered.map((p) => (
                <label key={p.id} className="flex items-center gap-2">
                  <input type="checkbox" checked={ids.includes(p.id)} onChange={(e) => {
                    const next = e.target.checked ? [...ids, p.id] : ids.filter((i) => i !== p.id);
                    setIds(next);
                    const sum = delivered.filter((d) => next.includes(d.id)).reduce((t, d) => t + Number(d.value || 0), 0);
                    setAmount(sum > 0 ? String((order.can_override ? sum : Math.min(sum, limit)).toFixed(currencyDecimals())) : "");
                  }} />
                  <span className="flex-1">{p.garment_label || `Piece ${p.piece_seq}`}</span>
                  <span className="text-slate-500">{money(p.value || 0)}</span>
                </label>
              ))}
            </div>
            <p className="mt-1 text-xs text-slate-500">You can change the amount, for example half the price for a small stain.</p>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="return-amount">Compensation amount * (up to {money(limit)})</label>
            <input id="return-amount" type="number" min="0" step={moneyStep()} className={`${inputCls} h-10`} value={amount} onChange={(e) => setAmount(e.target.value)} />
            {num > limit + 0.001 ? (
              order.can_override ? (
                <label className="mt-1 flex items-center gap-2 text-xs text-amber-700">
                  <input type="checkbox" checked={above} onChange={(e) => setAbove(e.target.checked)} />
                  Above the limit of {money(limit)} (manager override, the reason is saved)
                </label>
              ) : <p className="mt-1 text-xs text-red-600">More than the limit of {money(limit)}. Ask a manager to override.</p>
            ) : null}
          </div>
          {split}
          {howButtons("Pay back now")}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="return-date">Date</label>
            <input id="return-date" type="date" className={`${inputCls} h-10`} value={date} max={todayLocalDate()} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
      )}
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="return-reason">Reason *</label>
        <input id="return-reason" className={inputCls} placeholder="Returned, torn, colour run, lost..." value={reason} onChange={(e) => setReason(e.target.value)} />
        {reason.trim().length < 3 ? <p className="mt-1 text-xs text-amber-700">Type reason</p> : null}
      </div>
      <div className="flex gap-2 pt-1">
        <button type="button" className={`${btnSecondary} flex-1`} disabled={busy} onClick={onClose}>Close</button>
        <button type="button" className={`${btnPrimary} flex-1`} disabled={busy || bad} onClick={() => void submit()}>
          {busy ? "Saving…" : mode === "rewash" ? "Send for re-wash" : mode === "return" ? (settledByBalance ? "Return" : choose === "refund" ? "Return and refund" : "Return, keep credit")
            : settledByBalance ? "Save compensation" : choose === "refund" ? "Pay compensation" : "Save credit"}
        </button>
      </div>
    </div>
  ));
}
