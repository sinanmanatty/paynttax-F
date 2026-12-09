// Shared payment form for the POS: summary, quick amounts, method buttons, bank, cash change, balance after.
// Methods are the ERP ones: Cash, Bank (Primary bank first) and every "List in Payment Mode" ledger.
import { useState } from "react";
import toast from "react-hot-toast";
import { updateBank } from "../../services/creations/bankService";
import { useAuthStore } from "../../store/authStore";
import { hasPermission } from "../../utils/permissionAliases";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import Select from "../../components/common/Select";
import DecimalInput from "../../components/common/DecimalInput";
import type { LaundryAny } from "../../services/laundry/laundryService";
import { money } from "./laundryFormat";
import { roundNearest, settledWithin } from "../../utils/money";

export type PayValue = { amount: number; method: string; bankId: number | null };

export default function LaundryPaymentBox({ total, paid = 0, paidLabel = "Already paid", due, value, onChange, modes, banks, amountLocked = false, dueLabel = "To collect" }: {
  total: number; paid?: number; paidLabel?: string; due: number; value: PayValue; onChange: (next: PayValue) => void;
  modes: LaundryAny[]; banks: LaundryAny[]; amountLocked?: boolean; dueLabel?: string;
}) {
  const permissions = useAuthStore((st) => st.permissions);
  const canBank = hasPermission(permissions, "BANK");
  const [primaryId, setPrimaryId] = useState<number | null>(null); // after "Set as primary" here
  const isPrimary = (b: LaundryAny) => (primaryId != null ? b.id === primaryId : !!b.is_primary);
  const pickMethod = (code: string) => {
    const needsBank = modes.find((m) => m.code === code)?.needs_bank;
    const chosen = banks.find(isPrimary)?.id ?? (banks.length === 1 ? banks[0].id : null);
    set({ method: code, bankId: needsBank ? chosen : null });
  };
  const makePrimary = async () => {
    if (!value.bankId) return;
    try {
      await updateBank(value.bankId, { is_primary: true });
      setPrimaryId(value.bankId);
      toast.success("Primary bank saved");
    } catch {
      toast.error("Could not save the primary bank.");
    }
  };
  const [given, setGiven] = useState(0);
  const amount = Math.min(Math.max(Number(value.amount) || 0, 0), due);
  const mode = modes.find((m) => m.code === value.method);
  const isCash = String(value.method).toUpperCase() === "CASH";
  const change = isCash && given > amount ? given - amount : 0;
  const set = (patch: Partial<PayValue>) => onChange({ ...value, ...patch });
  const chip = "h-8 rounded border border-slate-300 bg-white px-3 text-xs font-semibold text-[#102c57] hover:border-[#0146AD] disabled:opacity-40";

  return (
    <div className="space-y-3">
      <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 text-sm">
        {paid > settledWithin() ? (
          <>
            <div className="flex justify-between text-slate-600"><span>Order total</span><span>{money(total)}</span></div>
            <div className="flex justify-between text-slate-600"><span>{paidLabel}</span><span>- {money(paid)}</span></div>
          </>
        ) : null}
        <div className={`flex justify-between text-base font-bold text-[#102c57] ${paid > settledWithin() ? "mt-1 border-t border-slate-200 pt-1" : ""}`}><span>{dueLabel}</span><span>{money(due)}</span></div>
      </div>

      <div>
        <div className="mb-1 text-sm font-medium text-slate-600">Paid by</div>
        {modes.length <= 4 ? (
          <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${Math.max(modes.length, 1)}, minmax(0, 1fr))` }} role="radiogroup" aria-label="Payment method">
            {modes.map((m) => (
              <button key={m.code} type="button" role="radio" aria-checked={value.method === m.code}
                className={`h-12 rounded border text-base font-semibold ${value.method === m.code ? "border-[#102c57] bg-[#102c57] text-white" : "border-slate-300 bg-white text-[#102c57] hover:border-[#0146AD]"}`}
                onClick={() => pickMethod(m.code)}>{m.label}</button>
            ))}
          </div>
        ) : (
          <Select className={selectCls} aria-label="Payment method" value={value.method} onChange={(e) => pickMethod(e.target.value)}>
            {modes.map((m) => <option key={m.code} value={m.code}>{m.label}</option>)}
          </Select>
        )}
        {mode?.needs_bank ? (
          <div className="mt-1 flex gap-1">
            <Select className={`${selectCls} flex-1`} aria-label="Bank account" value={value.bankId ?? ""} onChange={(e) => set({ bankId: e.target.value ? Number(e.target.value) : null })}>
              <option value="">Choose bank account</option>
              {banks.map((b) => <option key={b.id} value={b.id}>{b.name}{isPrimary(b) ? " (Primary)" : ""}</option>)}
            </Select>
            {canBank && value.bankId && !banks.some((b) => b.id === value.bankId && isPrimary(b)) ? (
              <button type="button" className={chip} onClick={() => void makePrimary()}>Set as primary</button>
            ) : null}
          </div>
        ) : null}
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <label className="text-xs font-medium text-slate-600" htmlFor="pay-amount">Amount received</label>
          {!amountLocked ? (
            <span className="flex gap-1">
              <button type="button" className={chip} onClick={() => set({ amount: due })}>Full</button>
              <button type="button" className={chip} onClick={() => set({ amount: roundNearest(due / 2) })}>Half</button>
              <button type="button" className={chip} onClick={() => set({ amount: 0 })}>None</button>
            </span>
          ) : null}
        </div>
        <DecimalInput id="pay-amount" className={`${inputCls} h-11 text-lg font-semibold`} aria-label="Amount received" disabled={amountLocked}
          value={value.amount} blankZero placeholder="0.00" onValueChange={(next) => set({ amount: next ?? 0 })} />
        {Number(value.amount) > due + settledWithin() ? <p className="mt-1 text-xs text-red-600">More than the amount due ({money(due)}).</p> : null}
      </div>

      {isCash && amount > 0 ? (
        <div className="grid grid-cols-2 gap-2">
          <div><label className="mb-1 block text-xs font-medium text-slate-600">Cash given</label>
            <DecimalInput className={inputCls} aria-label="Cash given" value={given} blankZero placeholder={String(amount)} onValueChange={(next) => setGiven(next ?? 0)} /></div>
          <div><div className="mb-1 text-xs font-medium text-slate-600">Change to return</div>
            <div className="flex h-9 items-center rounded border border-slate-200 bg-slate-50 px-2 text-sm font-bold text-green-700">{money(change)}</div></div>
        </div>
      ) : null}

      <div className="flex justify-between text-sm font-semibold">
        <span>Balance after this</span>
        <span className={due - amount > settledWithin() ? "text-amber-700" : "text-green-700"}>{money(Math.max(due - amount, 0))}</span>
      </div>
    </div>
  );
}
