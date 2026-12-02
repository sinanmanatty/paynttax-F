// Money going back to a customer: the cancel-order dialog (refund by Payment, or keep as customer credit)
// and the "refund credit" dialog. Refunds are Payment vouchers in the method staff pick.
import { useState } from "react";
import toast from "react-hot-toast";
import { X } from "lucide-react";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import Select from "../../components/common/Select";
import { apiErrorMessage } from "../../utils/apiError";
import { laundryApi, newRequestKey, type LaundryAny } from "../../services/laundry/laundryService";
import { btnDanger, btnPrimary, btnSecondary } from "./LaundryCommon";
import { money } from "./laundryFormat";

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
  const hasMoney = paid > 0.009;
  const needsBank = (payment?.modes || []).find((m: LaundryAny) => m.code === method.method)?.needs_bank;
  const blocked = hasMoney && how === "payment" && (!canRefund || (needsBank && !method.bankId));

  const submit = async () => {
    setBusy(true);
    try {
      const result = await laundryApi.cancel(order.id, reason.trim(), key, hasMoney ? how : "refund",
        hasMoney && how === "payment" ? { method: method.method, bank_id: method.bankId } : undefined);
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

  return shell(`Cancel ${order.token_display ? `Token ${order.token_display}` : order.order_no}?`, onClose, (
    <>
      <label className="mb-1 block text-xs font-medium text-slate-600">Reason *</label>
      <input className={inputCls} autoFocus aria-label="Cancel reason" placeholder="Why is it cancelled?" value={reason} onChange={(e) => setReason(e.target.value)} />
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
      {creditBack > 0.009 ? <p className="mt-2 text-xs text-slate-500">{money(creditBack)} of customer credit used on this order goes back to their account.</p> : null}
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
  const bad = !(amount > 0) || amount > credit + 0.009 || (needsBank && !method.bankId);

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
        <input id="refund-amount" className={`${inputCls} h-11 text-lg font-semibold`} inputMode="decimal" value={amount || ""}
          onChange={(e) => setAmount(Number(e.target.value) || 0)} />
        {amount > credit + 0.009 ? <p className="mt-1 text-xs text-red-600">More than the credit ({money(credit)}).</p> : null}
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
