import { useEffect, useMemo, useState } from "react";
import CommonModal from "../CommonModal";
import type { PayModeOption, PaymentMode, SplitAmounts } from "./ActionControls";
import type { SplitBankLeg } from "../../../pages/billing/restaurantSettle";
import { getFastCashOptions } from "../../../utils/fastCash";
import { currencySign, formatMoney } from "../../../utils/currency";
import { equalShare, nextEqualShare } from "../../../utils/equalSplit";
import { currencyDecimals, moneyStep, moneyTolerance, paymentSlack, roundNearest } from "../../../utils/money";

type Tab = { key: string; label: string; mode: PaymentMode; payModeId?: number; bank_id?: number };

const BASE_TABS: Tab[] = [
  { key: "CASH", label: "Cash", mode: "CASH" },
  { key: "BANK", label: "Bank", mode: "BANK" },
  { key: "CREDIT", label: "Due", mode: "CREDIT" },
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
type SplitRow = { id: number; tab: string; amount: number };

type Props = {
  open: boolean;
  total: number;
  splitAmounts: SplitAmounts;
  // The company's Payment Modes (GPay, Card...). Each is its own tab and settles into its own bank; empty means the one Card tab.
  payModes?: PayModeOption[];
  bankLegs?: SplitBankLeg[];
  onBankLegsChange?: (legs: SplitBankLeg[]) => void;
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
  payModes = [],
  bankLegs = [],
  onBankLegsChange,
  onAmountChange,
  onClose,
  onConfirm,
}: Props) {
  const [rows, setRows] = useState<SplitRow[]>([]);
  const tabs = useMemo<Tab[]>(
    () => payModes.length
      ? [BASE_TABS[0], ...payModes.map((m): Tab => ({ key: `PM${m.id}`, label: m.name, mode: "BANK", payModeId: m.id, bank_id: m.bank_id })), BASE_TABS[2]]
      : BASE_TABS,
    [payModes],
  );
  const [activeMode, setActiveMode] = useState<string>("CASH");
  const [splitSection, setSplitSection] = useState<"method" | "equal">("method");
  const [amountInput, setAmountInput] = useState("");
  const [error, setError] = useState("");
  // Equal split: number of guests sharing the bill (default 2 in equal tab).
  const [guestsInput, setGuestsInput] = useState("2");

  // Re-seed the row list from whatever's already in splitAmounts (e.g. the
  // "Tap to edit" reopen) every time the modal opens -- same
  // useEffect([open]) pattern MultiplePaymentModal.tsx uses.
  useEffect(() => {
    if (open) {
      setRows(
        [
          ...tabs.filter((tab) => tab.mode !== "BANK").map((tab) => ({ id: Date.now() + Math.random(), tab: tab.key, amount: parseFloat(splitAmounts[tab.mode]) || 0 })),
          ...(payModes.length
            ? bankLegs.map((leg) => ({ id: Date.now() + Math.random(), tab: `PM${leg.payModeId}`, amount: leg.amount }))
            : [{ id: Date.now() + Math.random(), tab: "BANK", amount: parseFloat(splitAmounts.BANK) || 0 }]),
        ].filter((row) => row.amount > 0),
      );
      setActiveMode("CASH");
      setSplitSection("method");
      setAmountInput("");
      setGuestsInput("2");
      setError("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Keep the parent's per-mode SplitAmounts in sync with the row list --
  // ActionControls.tsx's split summary chip and RestaurantCafePOS.tsx's
  // Settle Bill payload both read that record, so nothing downstream of
  // this modal needs to know rows exist.
  useEffect(() => {
    (["CASH", "BANK", "CREDIT"] as PaymentMode[]).forEach((mode) => {
      const sum = rows
        .filter((row) => tabs.find((t) => t.key === row.tab)?.mode === mode)
        .reduce((s, row) => s + row.amount, 0);
      const current = parseFloat(splitAmounts[mode]) || 0;
      if (Math.abs(sum - current) > Math.min(0.001, moneyTolerance())) {
        onAmountChange(mode, sum ? sum.toFixed(currencyDecimals()) : "");
      }
    });
    if (payModes.length) {
      const legs = new Map<number, SplitBankLeg>();
      rows.forEach((row) => {
        const tab = tabs.find((t) => t.key === row.tab);
        if (!tab?.payModeId || !tab.bank_id) return;
        const prev = legs.get(tab.payModeId);
        legs.set(tab.payModeId, { payModeId: tab.payModeId, bank_id: tab.bank_id, amount: roundNearest((prev?.amount ?? 0) + row.amount) });
      });
      onBankLegsChange?.([...legs.values()]);
    }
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

    setRows((prev) => [...prev, { id: Date.now(), tab: activeMode, amount }]);
    setAmountInput("");
  };

  const guests = Math.floor(Number(guestsInput));
  const guestsValid = guests >= 2 && guests <= 50;
  const shareAmount = guestsValid ? equalShare(total, guests, roundNearest) : 0;
  const nextShare = guestsValid ? nextEqualShare(total, remaining, guests, roundNearest) : 0;
  const sharesLeft = guestsValid && shareAmount > 0 ? (remaining > 0 ? Math.max(Math.round(remaining / shareAmount), 1) : 0) : 0;

  // One guest's share goes on the selected mode, so each guest can pay their
  // own way (Cash / UPI / Card ...). Last share takes any rounding remainder.
  const handleAddShare = () => {
    setError("");
    if (!guestsValid) {
      setError("Enter 2 to 50 guests");
      return;
    }
    if (nextShare <= 0) return;
    setRows((prev) => [...prev, { id: Date.now(), tab: activeMode, amount: nextShare }]);
  };

  const handleFastCash = (amount: number) => {
    setError("");
    setRows((prev) => [...prev, { id: Date.now(), tab: "CASH", amount }]);
  };

  const handleRemove = (id: number) => {
    setRows((prev) => prev.filter((row) => row.id !== id));
    setError("");
  };

  return (
    <CommonModal open={open} onClose={onClose} title="Split Payment" width="max-w-md">
      <div className="space-y-3">
        <p className="text-xs text-slate-500">
          Divide <span className="font-bold text-[#081b3f]">{money(total)}</span> across more than one payment
          method.
        </p>

        <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setSplitSection("method");
              setError("");
            }}
            className={`h-9 rounded-md transition ${
              splitSection === "method" ? "bg-white text-[#081b3f] shadow-xs" : "text-slate-500 hover:text-slate-700"
            }`}
          >
            By Method
          </button>
          <button
            type="button"
            onClick={() => {
              setSplitSection("equal");
              setError("");
            }}
            className={`h-9 rounded-md transition ${
              splitSection === "equal" ? "bg-white text-[#6D28D9] shadow-xs" : "text-slate-500 hover:text-slate-700"
            }`}
          >
            Split Equally
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveMode(tab.key);
                setError("");
              }}
              className={`h-10 min-w-0 flex-1 truncate rounded-md border px-2 text-[11px] font-bold uppercase transition ${
                activeMode === tab.key
                  ? "border-[#6D28D9] bg-violet-50 text-[#6D28D9]"
                  : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {splitSection === "method" ? (
          <>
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

            {/* Row height is reserved on every tab so the dialog (and the Add button) never jumps when the tab changes. */}
            <div className="h-8">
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
            </div>
          </>
        ) : (
          <div className="space-y-2.5 rounded-lg border border-violet-200 bg-violet-50/50 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700">Number of guests</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Fewer guests"
                  onClick={() => setGuestsInput(String(Math.max(2, (Number(guestsInput) || 2) - 1)))}
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  −
                </button>
                <input
                  type="number"
                  min="2"
                  max="50"
                  inputMode="numeric"
                  aria-label="Split equally between guests"
                  value={guestsInput}
                  onChange={(e) => {
                    setGuestsInput(e.target.value);
                    setError("");
                  }}
                  className="h-8 w-14 rounded-md border border-slate-300 bg-white text-center text-sm font-bold outline-none focus:border-[#6D28D9]"
                />
                <button
                  type="button"
                  aria-label="More guests"
                  onClick={() => setGuestsInput(String(Math.min(50, (Number(guestsInput) || 2) + 1)))}
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  +
                </button>
              </div>
            </div>

            {guestsValid ? (
              <div className="flex items-center justify-between rounded-md bg-white px-3 py-2 text-xs">
                <span className="text-slate-500">Per guest ({guests} ways)</span>
                <span className="text-sm font-extrabold text-[#6D28D9]">{money(shareAmount)}</span>
              </div>
            ) : (
              <p className="text-center text-xs text-red-600">Enter 2 to 50 guests</p>
            )}

            <button
              type="button"
              onClick={handleAddShare}
              disabled={!guestsValid || nextShare <= 0}
              className="h-10 w-full rounded-md bg-[#6D28D9] text-xs font-bold text-white transition hover:bg-[#5b21b6] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {guestsValid && nextShare > 0
                ? `Add 1 share (${money(nextShare)}) via ${tabs.find((t) => t.key === activeMode)?.label ?? activeMode} · ${sharesLeft} left`
                : "All shares added"}
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-md border border-red-100 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">
            {error}
          </div>
        )}

        <div className="h-[132px] space-y-1.5 overflow-y-auto">
          {rows.length === 0 && (
            <p className="px-1 py-2 text-center text-xs text-slate-400">No splits added yet</p>
          )}
          {rows.map((row) => (
            <div
              key={row.id}
              className="flex h-10 items-center justify-between rounded-md bg-gray-100 px-3 text-xs font-bold text-[#1f2d5a]"
            >
              <span>
                {tabs.find((t) => t.key === row.tab)?.label ?? row.tab} — {money(row.amount)}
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
