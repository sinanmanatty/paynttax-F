// Sales Return: how the customer is repaid. One method (cash, bank, customer account credit) or a
// split of several legs. A bank leg can name the bank account; blank means the company's primary bank.
// A walk-in (Cash Sale) has no customer account, so credit is offered only when hasCustomer is true.
import { useEffect, useMemo, useState } from "react";
import { getBanks } from "../../services/creations/bankService";
import { getResponseList } from "../../utils/apiResponse";

export type RefundLeg = { id: number; mode: string; amount: number; bank_id?: number | null };

type BankOption = { id?: number; bank_id?: number; name?: string; is_primary?: boolean; payment_eligible?: boolean };

interface Props {
  total: number;
  hasCustomer: boolean;
  /** Walk-in bill: the server can pay it back through the bill's own payments. */
  canPayBackOriginal?: boolean;
  method: string;
  onMethodChange: (m: string) => void;
  legs: RefundLeg[];
  onLegsChange: (legs: RefundLeg[]) => void;
  bankId: number | null;
  onBankIdChange: (id: number | null) => void;
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const bankKey = (b: BankOption) => b.id ?? b.bank_id;

export default function RefundMethodSection({
  total, hasCustomer, canPayBackOriginal = false, method, onMethodChange, legs, onLegsChange, bankId, onBankIdChange,
}: Props) {
  const [banks, setBanks] = useState<BankOption[]>([]);
  useEffect(() => {
    getBanks().then((res) => setBanks(getResponseList<BankOption>(res))).catch(() => setBanks([]));
  }, []);
  const eligible = useMemo(() => banks.filter((b) => b.payment_eligible), [banks]);

  const modes = [
    ...(canPayBackOriginal ? [{ v: "ORIGINAL", l: "Same way the bill was paid" }] : []),
    ...(hasCustomer ? [{ v: "CREDIT_NOTE", l: "Customer account credit" }] : []),
    { v: "CASH", l: "Cash refund" },
    { v: "BANK", l: "Bank refund" },
    { v: "MULTIPLE", l: "Split refund" },
  ];
  const legModes = modes.filter((m) => m.v !== "MULTIPLE" && m.v !== "ORIGINAL");

  const legSum = round2(legs.reduce((s, l) => s + (Number(l.amount) || 0), 0));
  const remaining = round2(total - legSum);

  const bankSelect = (value: number | null, onChange: (v: number | null) => void, label: string) => (
    <select
      aria-label={label}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
      className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm"
    >
      <option value="">Primary bank</option>
      {eligible.map((b) => (
        <option key={bankKey(b)} value={bankKey(b)}>{b.name}</option>
      ))}
    </select>
  );

  const changeMethod = (m: string) => {
    onMethodChange(m);
    if (m === "MULTIPLE") {
      const first = legModes[0].v;
      const half = round2(total / 2);
      onLegsChange([
        { id: 1, mode: first, amount: half, bank_id: null },
        { id: 2, mode: "CASH", amount: round2(total - half), bank_id: null },
      ]);
    } else {
      onLegsChange([]);
    }
  };

  const updateLeg = (id: number, patch: Partial<RefundLeg>) =>
    onLegsChange(legs.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  const addLeg = () =>
    onLegsChange([...legs, { id: Math.max(0, ...legs.map((l) => l.id)) + 1, mode: "CASH", amount: Math.max(0, remaining), bank_id: null }]);
  const removeLeg = (id: number) => onLegsChange(legs.filter((l) => l.id !== id));

  return (
    <div className="space-y-2" data-testid="refund-method-section">
      <div className="flex items-center gap-3">
        <label htmlFor="refund-method" className="text-sm font-semibold text-gray-700">Refund Method</label>
        <select
          id="refund-method"
          value={method || "CASH"}
          onChange={(e) => changeMethod(e.target.value)}
          className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm"
        >
          {modes.map((m) => <option key={m.v} value={m.v}>{m.l}</option>)}
        </select>
        {method === "BANK" && bankSelect(bankId, onBankIdChange, "Refund bank")}
      </div>

      {method === "MULTIPLE" && (
        <div className="space-y-2 rounded-lg border border-gray-200 bg-white p-2">
          {legs.map((leg, index) => (
            <div key={leg.id} className="flex items-center gap-2">
              <select
                aria-label={`Split ${index + 1} method`}
                value={leg.mode}
                onChange={(e) => updateLeg(leg.id, { mode: e.target.value, bank_id: e.target.value === "BANK" ? leg.bank_id ?? null : null })}
                className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm"
              >
                {legModes.map((m) => <option key={m.v} value={m.v}>{m.l}</option>)}
              </select>
              {leg.mode === "BANK" && bankSelect(leg.bank_id ?? null, (v) => updateLeg(leg.id, { bank_id: v }), `Split ${index + 1} bank`)}
              <input
                aria-label={`Split ${index + 1} amount`}
                type="number"
                min={0}
                step="0.01"
                value={Number.isFinite(leg.amount) ? leg.amount : 0}
                onChange={(e) => updateLeg(leg.id, { amount: round2(Number(e.target.value) || 0) })}
                className="w-28 rounded-lg border border-gray-300 px-2 py-1.5 text-sm text-right"
              />
              {legs.length > 2 && (
                <button type="button" aria-label={`Remove split ${index + 1}`} onClick={() => removeLeg(leg.id)} className="text-sm text-red-600">Remove</button>
              )}
            </div>
          ))}
          <div className="flex items-center justify-between text-sm">
            <button type="button" onClick={addLeg} className="text-blue-600">+ Add split</button>
            <span className={remaining === 0 ? "text-green-700" : "text-red-600"}>
              {remaining === 0 ? "Split matches refund total" : `Remaining to allocate: ${remaining.toFixed(2)}`}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
