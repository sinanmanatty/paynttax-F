import { useState } from "react";

import type { ActiveRole } from "../../../store/posOrderStore";
import { useAuthStore } from "../../../store/authStore";
import { currencySign, formatMoney } from "../../../utils/currency";
import { roundNearest } from "../../../utils/money";

export type PaymentMode = "CASH" | "BANK" | "CREDIT";
type BankOption = { id: number; name: string };
// Split-tender amounts, keyed by the same PaymentMode values as the single
// -mode tabs (BANK tab is user-facing "Card", key stays BANK to match the
// backend's InvoicePaymentSplit.mode + settlement_ledger() switch). String
// values so an input can sit empty instead of forcing "0".
export type SplitAmounts = Record<PaymentMode, string>;

export type PayModeOption = { id: number; name: string; bank_id: number };

type Props = {
  activeRole: ActiveRole;
  canSendToKot: boolean;
  // Why KOT is disabled, shown to the cashier (undefined: nothing to explain).
  kotBlockedReason?: string;
  canSettleBill: boolean;
  sending: boolean;
  settling: boolean;
  paymentMode: PaymentMode;
  onPaymentModeChange: (mode: PaymentMode) => void;
  banks: BankOption[];
  bankId: number | null;
  onBankChange: (id: number | null) => void;
  // The company's active Payment Modes (Settings > Payment Modes: Card, GPay, PhonePe...). Each is tied to its own bank, so
  // picking one needs no bank dropdown. Empty: the old single "Card" button with a bank dropdown.
  payModes?: PayModeOption[];
  payModeId?: number | null;
  onPayModeSelect?: (id: number) => void;
  // Split toggle button itself lives in CartPanel.tsx (same row as
  // Total, 2026-09-03) -- this component only reads the mode to decide
  // tabs vs. the split summary chip. Actual amount entry moved into
  // SplitPaymentModal.tsx (2026-09-04) so "Split" opens a real modal
  // instead of swapping this panel into inline rows.
  splitMode: boolean;
  splitAmounts: SplitAmounts;
  // Bank parts of a split by Payment Mode; the summary chip names them (GPay 100) instead of one "Card" part.
  splitBankLegs?: { payModeId: number; amount: number }[];
  // Reopens SplitPaymentModal with the current amounts, for the cashier
  // to adjust a split they already entered.
  onEditSplit: () => void;
  // Starts split (opens the split dialog) or, in split mode, clears it. Without it the row has no Split radio.
  onToggleSplit?: () => void;
  // Grand total of the current cart -- used in the split summary chip's
  // per-method breakdown.
  total: number;
  onSendToKot: () => void;
  // Same send-to-KOT action, immediately followed by a KOT ticket print --
  // saves the cashier a second tap (KOT then F3 Reprint) on the common
  // "hand this straight to the kitchen printer" case.
  onSendToKotAndPrint: () => void;
  onSettleBill: () => void;
  // Same settle action, immediately followed by the invoice print form
  // (PrintModalContext -- see RestaurantCafePOS.tsx's handleSettleBill).
  onSettleBillAndPrint: () => void;
  onHold: () => void;
  // Clears the LOCAL unsent draft (cart + orderMeta) only -- never
  // touches a KOT already sent to the kitchen, and never calls a backend
  // cancel/delete (2026-09-04, see RestaurantCafePOS.tsx's handleDiscard).
  // Voiding an actual sent KOT is a deliberately separate action, kept
  // off this button -- that lives on the KOT List/Detail screens.
  onDiscard: () => void;
  // Delivery/Online orders only -- prints the rider-facing slip
  // (kotPrint.ts::printDeliverySlip). Undefined/false on Dine In/Takeaway,
  // where there's no rider handoff to slip.
  showDeliverySlip?: boolean;
  onPrintDeliverySlip?: () => void;
  // POS-CHARGES-01: when set, Save/Print settlement is unavailable (V2 order
  // with order-level charges -- settlement is Batch B). Undefined = legacy.
  settlementUnavailableReason?: string;
  // POS-CHARGES-01: when set, Hold is disabled (unsent V2 draft would lose
  // its server-side charges). Undefined = legacy/normal Hold.
  holdUnavailableReason?: string;
  canCancelKot?: boolean;
  onCancelKot?: () => void;
};

// "Card" is the cashier-facing label; backend key stays BANK (same
// payment_mode value / settlement ledger as before -- label-only rename,
// 2026-09-03).
// No brand color per method (2026-09-03) -- Cash/Card/Due/Other are plain
// rounded boxes now, selected state is just a neutral grey fill so the
// row doesn't read as color-coded status.
const MODE_TABS: { key: PaymentMode; label: string }[] = [
  { key: "CASH", label: "Cash" },
  { key: "BANK", label: "Bank" },
  { key: "CREDIT", label: "Due" },
];

const money = (n: number) => `${currencySign()}${formatMoney(roundNearest(n))}`;

// Compact warning: an amber icon; the message shows on hover, keyboard focus or tap (touch screens have no hover).
function NoticeIcon({ message, testId }: { message?: string; testId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="group relative inline-flex" data-testid={testId}>
      <button
        type="button"
        aria-label="Show warning"
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-xs font-extrabold text-slate-900"
      >
        !
      </button>
      <span
        role="status"
        className={`absolute bottom-full left-0 z-50 mb-2 w-72 rounded border border-amber-300 bg-amber-50 px-2 py-1.5 text-left text-xs font-medium text-amber-900 shadow-lg group-hover:block group-focus-within:block ${open ? "block" : "hidden"}`}
      >
        {message}
      </span>
    </span>
  );
}

export default function ActionControls({
  activeRole,
  canSendToKot,
  kotBlockedReason,
  canSettleBill,
  sending,
  settling,
  paymentMode,
  onPaymentModeChange,
  banks,
  bankId,
  onBankChange,
  payModes = [],
  payModeId = null,
  onPayModeSelect,
  splitMode,
  splitAmounts,
  splitBankLegs = [],
  onEditSplit,
  onToggleSplit,
  total,
  onSendToKot,
  onSendToKotAndPrint,
  onSettleBill,
  onSettleBillAndPrint,
  onHold,
  onDiscard,
  showDeliverySlip,
  onPrintDeliverySlip,
  settlementUnavailableReason,
  holdUnavailableReason,
  canCancelKot = false,
  onCancelKot,
}: Props) {
  const settleBlocked = Boolean(settlementUnavailableReason);
  const [menu, setMenu] = useState<null | "kot" | "more">(null);
  const useModes = payModes.length > 0 && Boolean(onPayModeSelect);
  // Waiter/Kitchen Staff structure (2026-09-01): a waiter punches orders
  // and sends them to the kitchen but never touches money -- Payment
  // Method and Settle Bill are cashier/admin-only actions (also enforced
  // server-side, see utils/roleGuard.py::no_waiter_kitchen on the invoice
  // create/post/pay endpoints; this hides the controls, the backend is
  // what actually blocks the request).
  const staffRole = useAuthStore((state) => state.staffRole);
  const isWaiter = staffRole === "waiter";

  const splitEntered = (["CASH", "BANK", "CREDIT"] as PaymentMode[]).reduce(
    (sum, mode) => sum + (parseFloat(splitAmounts[mode]) || 0),
    0,
  );
  const splitRemaining = roundNearest(total - splitEntered);
  const splitLabel = (key: PaymentMode) =>
    key === "BANK" && splitBankLegs.length > 0
      ? splitBankLegs.map((l) => `${payModes.find((m) => m.id === l.payModeId)?.name ?? "Bank"} ${money(l.amount)}`).join(" + ")
      : null;
  const splitBreakdown = (["CASH", "BANK", "CREDIT"] as PaymentMode[])
    .filter((key) => (parseFloat(splitAmounts[key]) || 0) > 0)
    .map((key) => splitLabel(key) ?? `${MODE_TABS.find((t) => t.key === key)?.label} ${money(parseFloat(splitAmounts[key]) || 0)}`)
    .join(" + ");

  const kotVisible = activeRole === "RESTAURANT";

  const pickMode = (apply: () => void) => {
    // Choosing a single payment method leaves split mode (clearing the split parts), like the Split radio's own toggle.
    if (splitMode) onToggleSplit?.();
    apply();
  };
  const radio = (key: string, label: string, checked: boolean, onSelect: () => void) => (
    <label key={key} className="flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap text-[13px] font-semibold text-white">
      <input type="radio" name="pos-payment" checked={checked} onChange={onSelect} className="h-4 w-4 accent-[#FFC107]" />
      {label}
    </label>
  );
  const buttonBase = "h-11 min-w-0 flex-1 whitespace-nowrap rounded-md px-1 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-50";
  const saveDisabled = settleBlocked || !canSettleBill || settling || (splitMode && splitRemaining !== 0);

  const holdNotice = holdUnavailableReason ? (
    <NoticeIcon testId="v2-hold-unavailable" message={holdUnavailableReason} />
  ) : null;

  return (
    <div className="border-t border-[#E0E0E0]">
      {/* Notices sit ABOVE the dark bar: this panel is bottom-anchored under the cart, so anything that appears later
          grows upward and never moves the payment row or the buttons under the cursor. */}
      <div className="space-y-1.5 px-2.5 pt-2">
        {showDeliverySlip && onPrintDeliverySlip && (
          <button
            type="button"
            onClick={onPrintDeliverySlip}
            className="h-10 w-full rounded-md bg-[#0369A1] text-sm font-bold text-white transition hover:bg-[#035182] active:bg-[#023d61]"
          >
            PRINT DELIVERY SLIP
          </button>
        )}
        {!isWaiter && !splitMode && paymentMode === "CREDIT" && (
          <p className="text-[11px] text-amber-700">Billed to customer's account — needs a real customer on the order.</p>
        )}
        {isWaiter && holdNotice}
      </div>

      {/* Dark footer: Total, then the payment method radios (Cash, each Payment Mode, Due, Split). */}
      {!isWaiter && (
        <div className="mt-2 bg-[#3B4047]">
          <div className="flex items-center justify-between px-3 pt-2">
            <span className="flex items-center gap-2">
              <span className="text-[13px] font-semibold text-slate-200">Total</span>
              {settleBlocked && (
                <NoticeIcon testId="v2-settlement-unavailable" message={settlementUnavailableReason} />
              )}
              {holdNotice}
            </span>
            <span className="text-[22px] font-extrabold leading-none text-[#FFC107]" data-testid="footer-total">{money(total)}</span>
          </div>
          <div className="flex flex-nowrap items-center justify-between gap-x-2 overflow-x-auto px-3 py-2.5" role="radiogroup" aria-label="Payment method">
            {radio("CASH", "Cash", !splitMode && paymentMode === "CASH", () => pickMode(() => onPaymentModeChange("CASH")))}
            {useModes
              ? payModes.map((m) => radio(`PM${m.id}`, m.name, !splitMode && paymentMode === "BANK" && payModeId === m.id,
                () => pickMode(() => onPayModeSelect?.(m.id))))
              : radio("BANK", "Bank", !splitMode && paymentMode === "BANK", () => pickMode(() => onPaymentModeChange("BANK")))}
            {radio("CREDIT", "Due", !splitMode && paymentMode === "CREDIT", () => pickMode(() => onPaymentModeChange("CREDIT")))}
            {onToggleSplit && radio("SPLIT", "Split", splitMode, () => (splitMode ? onEditSplit() : onToggleSplit()))}
          </div>
          {!useModes && !splitMode && paymentMode === "BANK" && (banks.length > 1 || bankId == null) && (
            <div className="flex flex-nowrap gap-1.5 overflow-x-auto px-3 pb-2.5" role="radiogroup" aria-label="Select bank">
              {banks.map((b) => {
                const selected = bankId === b.id; // only what is really sent: no primary bank = nothing picked yet
                return (
                  <button
                    key={b.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onBankChange(b.id)}
                    className={`h-8 shrink-0 whitespace-nowrap rounded-full border px-3 text-xs font-semibold transition ${
                      selected
                        ? "border-[#FFC107] bg-[#FFC107] text-[#1f2937]"
                        : "border-white/25 bg-white/10 text-slate-100 hover:bg-white/20"
                    }`}
                  >
                    {b.name}
                  </button>
                );
              })}
            </div>
          )}
          {splitMode && (
            <button
              type="button"
              onClick={onEditSplit}
              className="mx-3 mb-2.5 flex min-h-[40px] w-[calc(100%-1.5rem)] items-center justify-between gap-2 rounded-md bg-white/10 px-3 py-1.5 text-start text-white transition hover:bg-white/20"
            >
              <span className="min-w-0 truncate text-xs font-semibold">{splitBreakdown || "No amounts entered yet · tap to edit"}</span>
              <span className={`shrink-0 text-xs font-bold ${splitRemaining === 0 ? "text-[#7CE38B]" : "text-[#FF8A80]"}`}>
                {splitRemaining === 0 ? "Balanced" : money(splitRemaining)}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Buttons, one labelled row: Save, Save & Print, KOT, KOT & Print, Hold, Clear. Cancel KOT sits in the menu (only while a KOT is active). */}
      <div className="relative flex gap-1.5 p-2.5">
        {menu && <div className="fixed inset-0 z-10" aria-hidden onClick={() => setMenu(null)} />}
        {!isWaiter && (
          <>
            <button type="button" title={settlementUnavailableReason} onClick={onSettleBill} disabled={saveDisabled}
              className={`${buttonBase} bg-[#2E7D32] text-white hover:bg-[#276b2a] active:bg-[#1f5a22]`}>
              {settling ? "Saving…" : "Save"}
            </button>
            <button type="button" title={settlementUnavailableReason} onClick={onSettleBillAndPrint} disabled={saveDisabled}
              className={`${buttonBase} bg-[#2E7D32] text-white hover:bg-[#276b2a] active:bg-[#1f5a22]`}>
              Save &amp; Print
            </button>
          </>
        )}
        {!isWaiter && kotVisible && (
          <>
            <button type="button" title={kotBlockedReason} onClick={onSendToKot} disabled={!canSendToKot || sending}
              className={`${buttonBase} bg-[#1565C0] text-white hover:bg-[#0d4e9e] active:bg-[#0a3d7d]`}>
              {sending ? "Sending…" : "KOT"}
            </button>
            <button type="button" title={kotBlockedReason} onClick={onSendToKotAndPrint} disabled={!canSendToKot || sending}
              className={`${buttonBase} bg-[#1565C0] text-white hover:bg-[#0d4e9e] active:bg-[#0a3d7d]`}>
              KOT &amp; Print
            </button>
          </>
        )}
        <button type="button" onClick={onHold} disabled={Boolean(holdUnavailableReason)} title={holdUnavailableReason}
          className={`${buttonBase} border border-slate-400 bg-white text-slate-700 hover:bg-slate-50`}>
          Hold
        </button>
        {!isWaiter && (
          <button type="button" onClick={onDiscard}
            className={`${buttonBase} border border-red-300 bg-white text-red-600 hover:bg-red-50`}>
            Clear
          </button>
        )}
        {!isWaiter && canCancelKot && onCancelKot && (
          <div className="relative z-20">
            <button type="button" aria-label="More actions" aria-expanded={menu === "more"} onClick={() => setMenu(menu === "more" ? null : "more")}
              className="h-11 w-10 rounded-md border border-slate-300 bg-white text-lg font-bold text-slate-600 hover:bg-slate-50">
              ⋯
            </button>
            {menu === "more" && (
              <div className="absolute bottom-12 right-0 w-44 rounded-md border border-slate-200 bg-white p-1 shadow-lg">
                <button type="button" onClick={() => { setMenu(null); onCancelKot(); }}
                  title="Cancel active kitchen order ticket (requires manager authorization)"
                  className="h-9 w-full rounded px-2 text-start text-[12px] font-semibold text-red-700 hover:bg-red-50">
                  Cancel KOT
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
