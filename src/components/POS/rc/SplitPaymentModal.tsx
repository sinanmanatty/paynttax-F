import { useEffect, useState } from "react";
import CommonModal from "../CommonModal";
import type { PaymentMode, SplitAmounts } from "./ActionControls";
import { getFastCashOptions } from "../../../utils/fastCash";
import { currencySign, formatMoney } from "../../../utils/currency";
import { currencyDecimals, moneyStep, moneyTolerance, paymentSlack, roundNearest } from "../../../utils/money";

const MODE_TABS: { key: PaymentMode; label: string }[] = [
  { key: "CASH", label: "Cash" },
  { key: "BANK", label: "Card" },
  { key: "CREDIT", label: "Due" },
];

const money = (n: number) => `${currencySign()}${formatMoney(roundNearest(n))}`;

// One entered split row -- Add appends, trash removes. Same interaction
// pattern as the "normal POS" split-payment modal (MultiplePaymentModal.tsx
// / PaymentModeModal), ported onto the KOT POS screen: pick a mode, type
// an amount (blank = whatever's left), Add, repeat, remove any row, Apply
// once balanced. Kept to CASH/BANK/CREDIT only (matches what this screen's
// backend payload already accepts -- InvoicePaymentSplit.mode) and kept
// the Fast Cash presets under the Cash tab (poskot-only convenience, not
// in normal POS's version) since cashiers already rely on them here.
type SplitRow = { id: number; mode: PaymentMode; amount: number };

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
  const [rows, setRows] = useState<SplitRow[]>([]);
  const [activeMode, setActiveMode] = useState<PaymentMode>("CASH");
  const [amountInput, setAmountInput] = useState("");
  const [error, setError] = useState("");

  // Re-seed the row list from whatever's already in splitAmounts (e.g. the
  // "Tap to edit" reopen) every time the modal opens -- same
  // useEffect([open]) pattern MultiplePaymentModal.tsx uses.
  useEffect(() => {
    if (open) {
      setRows(
        MODE_TABS.map((tab) => ({
          id: Date.now() + Math.random(),
          mode: tab.key,
          amount: parseFloat(splitAmounts[tab.key]) || 0,
        })).filter((row) => row.amount > 0),
      );
      setActiveMode("CASH");
      setAmountInput("");
      setError("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Keep the parent's per-mode SplitAmounts in sync with the row list --
  // ActionControls.tsx's split summary chip and RestaurantCafePOS.tsx's
  // Settle Bill payload both read that record, so nothing downstream of
  // this modal needs to know rows exist.
  useEffect(() => {
    MODE_TABS.forEach((tab) => {
      const sum = rows
        .filter((row) => row.mode === tab.key)
        .reduce((s, row) => s + row.amount, 0);
      const current = parseFloat(splitAmounts[tab.key]) || 0;
      if (Math.abs(sum - current) > Math.min(0.001, moneyTolerance())) {
        onAmountChange(tab.key, sum ? sum.toFixed(currencyDecimals()) : "");
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

  const entered = rows.reduce((sum, row) => sum + row.amount, 0);
  const remaining = roundNearest(total - entered);
  const balanced = remaining === 0 && entered > 0;

  const cashFastOptions = getFastCashOptions(total);

  const handleAdd = () => {
    setError("");
    const fallback = remaining > 0 ? remaining : total;
    const raw = amountInput.trim() ? parseFloat(amountInput) : fallback;
    const amount = roundNearest(raw || 0);

    if (amount <= 0) {
      setError("Enter a valid amount");
      return;
    }
    if (amount > remaining + paymentSlack()) {
      setError("Amount cannot be more than balance");
      return;
    }

    setRows((prev) => [...prev, { id: Date.now(), mode: activeMode, amount }]);
    setAmountInput("");
  };

  const handleFastCash = (amount: number) => {
    setError("");
    setRows((prev) => [...prev, { id: Date.now(), mode: "CASH", amount }]);
  };

  const handleRemove = (id: number) => {
    setRows((prev) => prev.filter((row) => row.id !== id));
    setError("");
  };

  return (
    <CommonModal open={open} onClose={onClose} title="Split Payment" width="max-w-sm">
      <div className="space-y-3">
        <p className="text-xs text-slate-500">
          Divide <span className="font-bold text-[#081b3f]">{money(total)}</span> across more than one payment
          method.
        </p>

        <div className="flex gap-2">
          {MODE_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveMode(tab.key);
                setError("");
              }}
              className={`h-11 flex-1 rounded-md border text-xs font-bold uppercase transition ${
                activeMode === tab.key
                  ? "border-[#6D28D9] bg-violet-50 text-[#6D28D9]"
                  : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <input
            type="number"
            min="0"
            step={moneyStep()}
            inputMode="decimal"
            placeholder={`0.00 (blank = ${money(Math.max(remaining, 0))})`}
            value={amountInput}
            onChange={(e) => {
              setAmountInput(e.target.value);
              setError("");
            }}
            className="h-11 w-full rounded-md border border-[#E0E0E0] px-3 text-sm outline-none focus:border-[#0D47A1]"
          />
          <button
            type="button"
            onClick={handleAdd}
            className="h-11 shrink-0 rounded-md bg-[#0b74c4] px-4 text-sm font-bold text-white transition hover:bg-[#075f9f]"
          >
            Add
          </button>
        </div>

        {activeMode === "CASH" && cashFastOptions.length > 0 && (
          <div className="flex gap-1.5">
            {cashFastOptions.map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => handleFastCash(opt.amount)}
                className="h-8 flex-1 rounded-md border border-slate-300 bg-white text-[10px] font-bold text-slate-600 transition hover:bg-slate-50 active:scale-95"
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="rounded-md border border-red-100 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">
            {error}
          </div>
        )}

        <div className="min-h-[44px] max-h-[160px] space-y-1.5 overflow-y-auto">
          {rows.length === 0 && (
            <p className="px-1 py-2 text-center text-xs text-slate-400">No splits added yet</p>
          )}
          {rows.map((row) => (
            <div
              key={row.id}
              className="flex h-10 items-center justify-between rounded-md bg-gray-100 px-3 text-xs font-bold text-[#1f2d5a]"
            >
              <span>
                {MODE_TABS.find((t) => t.key === row.mode)?.label ?? row.mode} — {money(row.amount)}
              </span>
              <button
                type="button"
                onClick={() => handleRemove(row.id)}
                className="text-red-600 hover:text-red-700"
                aria-label="Remove split"
              >
                ✕
              </button>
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
