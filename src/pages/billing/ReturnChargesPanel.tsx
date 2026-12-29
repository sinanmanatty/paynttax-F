import { formatMoney } from "../../utils/currency";
import { moneyStep, roundMoney, settledWithin } from "../../utils/money";
import type { ReturnCharge } from "./returnCharges";

/** The charges of the bill (packaging, service charge, municipality fee ...), to tick what of them goes back to the guest. */
export default function ReturnChargesPanel({ charges, onChange, readOnly = false }: {
  charges: ReturnCharge[];
  onChange: (charges: ReturnCharge[]) => void;
  readOnly?: boolean;
}) {
  if (charges.length === 0) return null;
  const set = (id: number, change: Partial<ReturnCharge>) =>
    onChange(charges.map((c) => (c.source_invoice_item_id === id ? { ...c, ...change } : c)));

  return (
    <fieldset disabled={readOnly} className="rounded-xl border border-gray-200 p-3 text-sm">
      <legend className="px-1 font-medium text-[#1b2b52]">Charges on this bill</legend>
      {!readOnly && (
        <p className="mb-2 text-xs text-slate-500">
          Tick what goes back to the customer. Amounts include tax.
          {charges.some((c) => c.percent) && " A percentage follows the items you return until you type an amount."}
        </p>
      )}
      <div className="max-w-3xl space-y-2">
        {charges.map((charge) => {
          const left = charge.remaining_total > settledWithin();
          const back = charge.total - charge.remaining_total;
          return (
            <div key={charge.source_invoice_item_id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <label className="flex min-w-[220px] flex-1 items-center gap-2">
                <input
                  type="checkbox"
                  checked={charge.picked}
                  disabled={!left}
                  onChange={(e) => set(charge.source_invoice_item_id, {
                    picked: e.target.checked, typed: false, amount: e.target.checked ? String(roundMoney(charge.remaining_total)) : "",
                  })}
                />
                <span>
                  {charge.name}
                  {charge.liability && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900">Fee collected for others</span>}
                </span>
              </label>
              <input
                type="number"
                inputMode="decimal"
                aria-label={`Amount of ${charge.name} to pay back`}
                min={0}
                max={roundMoney(charge.remaining_total)}
                step={moneyStep()}
                value={charge.amount}
                disabled={!charge.picked}
                onChange={(e) => set(charge.source_invoice_item_id, { amount: e.target.value, typed: true })}
                className="h-9 w-32 rounded-md border border-gray-300 px-2 text-right disabled:bg-gray-50"
              />
              {!readOnly && (
                <span className="w-56 text-xs text-slate-500">
                  {left ? `of ${formatMoney(charge.remaining_total)}` : "Nothing left"}
                  {back > settledWithin() && `, ${formatMoney(back)} already paid back`}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
