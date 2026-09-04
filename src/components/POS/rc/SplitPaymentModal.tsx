import CommonModal from "../CommonModal";
import type { PaymentMode, SplitAmounts } from "./ActionControls";
import { getFastCashOptions } from "../../../utils/fastCash";

const MODE_TABS: { key: PaymentMode; label: string }[] = [
  { key: "CASH", label: "Cash" },
  { key: "BANK", label: "Card" },
  { key: "CREDIT", label: "Due" },
];

const money = (n: number) => `₹${(Math.round(n * 100) / 100).toFixed(2)}`;

type Props = {
  open: boolean;
  total: number;
  splitAmounts: SplitAmounts;
  onAmountChange: (mode: PaymentMode, value: string) => void;
  onClose: () => void;
  // Only called once the entered amounts add up to the grand total --
  // ActionControls.tsx's Save button independently re-checks this too
  // (splitMode && splitRemaining !== 0 stays disabled), this is just the
  // first gate so the cashier can't leave the modal in a half-entered state.
  onConfirm: () => void;
};

export default function SplitPaymentModal({
  open,
  total,
  splitAmounts,
  onAmountChange,
  onClose,
  onConfirm,
}: Props) {
  const entered = MODE_TABS.reduce((sum, tab) => sum + (parseFloat(splitAmounts[tab.key]) || 0), 0);
  const remaining = Math.round((total - entered) * 100) / 100;
  const balanced = remaining === 0 && entered > 0;

  // One tap per method fills in whatever's left -- e.g. ₹500 total, ₹200
  // typed into Cash, tapping this on Card fills ₹300 instead of the
  // cashier doing the subtraction by hand.
  const fillRemaining = (mode: PaymentMode) => {
    const current = parseFloat(splitAmounts[mode]) || 0;
    const fill = Math.max(current + remaining, 0);
    onAmountChange(mode, fill ? fill.toFixed(2) : "");
  };

  // Fast Cash presets against the whole bill (not just what's left to
  // balance) -- same [Exact][note][note] pattern as the single-mode CASH
  // tab in ActionControls.tsx. A preset that overshoots what's left just
  // shows up in the Remaining indicator like any other over-typed amount;
  // split payments have no separate "change" concept to model here.
  const cashFastOptions = getFastCashOptions(total);

  return (
    <CommonModal open={open} onClose={onClose} title="Split Payment" width="max-w-sm">
      <div className="space-y-3">
        <p className="text-xs text-slate-500">
          Divide <span className="font-bold text-[#081b3f]">{money(total)}</span> across more than one payment
          method.
        </p>

        <div className="space-y-2">
          {MODE_TABS.map((tab) => (
            <div key={tab.key}>
              <div className="flex items-center gap-2">
                <span className="h-11 w-16 shrink-0 rounded-md border border-slate-300 bg-slate-100 text-center text-xs font-bold uppercase leading-[44px] text-slate-600">
                  {tab.label}
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={splitAmounts[tab.key]}
                  onChange={(e) => onAmountChange(tab.key, e.target.value)}
                  className="h-11 w-full rounded-md border border-[#E0E0E0] px-3 text-sm outline-none focus:border-[#0D47A1]"
                />
                <button
                  type="button"
                  onClick={() => fillRemaining(tab.key)}
                  disabled={remaining === 0}
                  className="h-11 shrink-0 rounded-md border border-slate-300 px-2.5 text-[11px] font-bold text-slate-600 transition hover:bg-slate-50 active:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Fill
                </button>
              </div>
              {tab.key === "CASH" && cashFastOptions.length > 0 && (
                <div className="mt-1.5 flex gap-1.5 ps-[72px]">
                  {cashFastOptions.map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => onAmountChange("CASH", opt.amount.toFixed(2))}
                      className={`h-8 flex-1 rounded-md border text-[10px] font-bold transition active:scale-95 ${
                        parseFloat(splitAmounts.CASH) === opt.amount
                          ? "border-[#2E7D32] bg-[#2E7D32] text-white"
                          : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 text-xs font-bold">
          <span className="text-slate-500">Total {money(total)}</span>
          <span className={remaining === 0 ? "text-[#2E7D32]" : "text-[#DC2626]"}>
            {remaining === 0 ? "Balanced" : `Remaining ${money(remaining)}`}
          </span>
        </div>

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-md border border-[#E0E0E0] text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!balanced}
            className="h-11 flex-1 rounded-md bg-[#6D28D9] text-sm font-bold text-white transition hover:bg-[#5b21b6] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Apply Split
          </button>
        </div>
      </div>
    </CommonModal>
  );
}
