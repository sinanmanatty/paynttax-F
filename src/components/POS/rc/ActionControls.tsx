import { useEffect, useState } from "react";
import type { ActiveRole } from "../../../store/posOrderStore";
import { useAuthStore } from "../../../store/authStore";
import { getFastCashOptions } from "../../../utils/fastCash";

export type PaymentMode = "CASH" | "BANK" | "CREDIT";
type BankOption = { id: number; name: string };
// Split-tender amounts, keyed by the same PaymentMode values as the single
// -mode tabs (BANK tab is user-facing "Card", key stays BANK to match the
// backend's InvoicePaymentSplit.mode + settlement_ledger() switch). String
// values so an input can sit empty instead of forcing "0".
export type SplitAmounts = Record<PaymentMode, string>;

type Props = {
  activeRole: ActiveRole;
  canSendToKot: boolean;
  canSettleBill: boolean;
  sending: boolean;
  settling: boolean;
  paymentMode: PaymentMode;
  onPaymentModeChange: (mode: PaymentMode) => void;
  banks: BankOption[];
  bankId: number | null;
  onBankChange: (id: number | null) => void;
  // Split toggle button itself lives in CartPanel.tsx (same row as
  // Total, 2026-09-03) -- this component only reads the mode to decide
  // tabs vs. the split summary chip. Actual amount entry moved into
  // SplitPaymentModal.tsx (2026-09-04) so "Split" opens a real modal
  // instead of swapping this panel into inline rows.
  splitMode: boolean;
  splitAmounts: SplitAmounts;
  // Reopens SplitPaymentModal with the current amounts, for the cashier
  // to adjust a split they already entered.
  onEditSplit: () => void;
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
  // Transfer Table -- only meaningful once something's actually been sent
  // to the kitchen on a real table (Dine In, RESTAURANT role); parent
  // computes hasActiveKot from orderMeta.activeKotIds.length > 0.
  hasActiveKot: boolean;
  currentTableId: number | null;
  onTransferTable: () => void;
  // Delivery/Online orders only -- prints the rider-facing slip
  // (kotPrint.ts::printDeliverySlip). Undefined/false on Dine In/Takeaway,
  // where there's no rider handoff to slip.
  showDeliverySlip?: boolean;
  onPrintDeliverySlip?: () => void;
};

// "Card" is the cashier-facing label; backend key stays BANK (same
// payment_mode value / settlement ledger as before -- label-only rename,
// 2026-09-03).
// No brand color per method (2026-09-03) -- Cash/Card/Due/Other are plain
// rounded boxes now, selected state is just a neutral grey fill so the
// row doesn't read as color-coded status.
const MODE_TABS: { key: PaymentMode; label: string }[] = [
  { key: "CASH", label: "Cash" },
  { key: "BANK", label: "Card" },
  { key: "CREDIT", label: "Due" },
];
const TAB_INACTIVE = "border border-slate-300 bg-white text-slate-600 hover:bg-slate-50";
const TAB_ACTIVE = "border border-slate-600 bg-slate-600 text-white";

const money = (n: number) => `₹${(Math.round(n * 100) / 100).toFixed(2)}`;

export default function ActionControls({
  activeRole,
  canSendToKot,
  canSettleBill,
  sending,
  settling,
  paymentMode,
  onPaymentModeChange,
  banks,
  bankId,
  onBankChange,
  splitMode,
  splitAmounts,
  onEditSplit,
  total,
  onSendToKot,
  onSendToKotAndPrint,
  onSettleBill,
  onSettleBillAndPrint,
  onHold,
  onDiscard,
  hasActiveKot,
  currentTableId,
  onTransferTable,
  showDeliverySlip,
  onPrintDeliverySlip,
}: Props) {
  // Waiter/Kitchen Staff structure (2026-09-01): a waiter punches orders
  // and sends them to the kitchen but never touches money -- Payment
  // Method and Settle Bill are cashier/admin-only actions (also enforced
  // server-side, see utils/roleGuard.py::no_waiter_kitchen on the invoice
  // create/post/pay endpoints; this hides the controls, the backend is
  // what actually blocks the request).
  const staffRole = useAuthStore((state) => state.staffRole);
  const isWaiter = staffRole === "waiter";

  // Fast Cash -- ephemeral, cashier-facing only. Nothing here is sent to
  // the backend (Settle Bill still posts the cart's actual grand_total
  // regardless of what's tendered); this only computes change to hand
  // back the customer.
  const [cashTendered, setCashTendered] = useState("");
  const fastCashOptions = getFastCashOptions(total);
  const tenderedNum = parseFloat(cashTendered);
  const changeDue = !isNaN(tenderedNum) ? Math.round((tenderedNum - total) * 100) / 100 : null;
  // Clear whenever the bill total moves (new cart / settled / items
  // changed) so a stale tendered amount never sits under a different
  // total than the one it was typed against.
  useEffect(() => {
    setCashTendered("");
  }, [total]);

  const splitEntered = (["CASH", "BANK", "CREDIT"] as PaymentMode[]).reduce(
    (sum, mode) => sum + (parseFloat(splitAmounts[mode]) || 0),
    0,
  );
  const splitRemaining = Math.round((total - splitEntered) * 100) / 100;
  const splitBreakdown = MODE_TABS.filter((tab) => (parseFloat(splitAmounts[tab.key]) || 0) > 0)
    .map((tab) => `${tab.label} ${money(parseFloat(splitAmounts[tab.key]) || 0)}`)
    .join(" + ");

  const kotVisible = activeRole === "RESTAURANT";

  return (
    <div className="space-y-2 border-t border-[#E0E0E0] p-2.5">
      {!isWaiter && (
        <div>
          {!splitMode && (
            <>
              {/* Cash / Card / Due / Other -- one row. Other has no real
                  channel behind it yet (deferred 2026-09-03, see project
                  memory), shown disabled so the row reads complete without
                  wiring a dead button live. */}
              <div className="flex gap-2">
                {MODE_TABS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => onPaymentModeChange(tab.key)}
                    className={`h-11 flex-1 rounded-md text-xs font-bold uppercase tracking-wide transition active:scale-95 ${
                      paymentMode === tab.key ? TAB_ACTIVE : TAB_INACTIVE
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
                <button
                  type="button"
                  disabled
                  title="Not set up yet"
                  className="h-11 flex-1 cursor-not-allowed rounded-md border border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-400"
                >
                  Other
                </button>
              </div>
              {paymentMode === "BANK" && (
                <select
                  value={bankId ?? ""}
                  onChange={(e) => onBankChange(e.target.value ? Number(e.target.value) : null)}
                  className="mt-2 h-9 w-full rounded-md border border-[#E0E0E0] px-2 text-sm outline-none focus:border-[#0D47A1]"
                >
                  <option value="">Default bank</option>
                  {banks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              )}
              {paymentMode === "CASH" && fastCashOptions.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  <div className="flex gap-1.5">
                    {fastCashOptions.map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setCashTendered(String(opt.amount))}
                        className={`h-9 flex-1 rounded-md border text-[11px] font-bold transition active:scale-95 ${
                          tenderedNum === opt.amount
                            ? "border-[#2E7D32] bg-[#2E7D32] text-white"
                            : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      placeholder="Tendered amount"
                      value={cashTendered}
                      onChange={(e) => setCashTendered(e.target.value)}
                      className="h-9 flex-1 rounded-md border border-[#E0E0E0] px-2.5 text-sm outline-none focus:border-[#0D47A1]"
                    />
                    {changeDue !== null && (
                      <span
                        className={`shrink-0 text-xs font-bold ${
                          changeDue >= 0 ? "text-[#2E7D32]" : "text-[#DC2626]"
                        }`}
                      >
                        {changeDue >= 0 ? `Change ${money(changeDue)}` : `Short ${money(Math.abs(changeDue))}`}
                      </span>
                    )}
                  </div>
                </div>
              )}
              {paymentMode === "CREDIT" && (
                <p className="mt-1.5 text-[11px] text-amber-700">
                  Billed to customer's account — needs a real customer on the order.
                </p>
              )}
            </>
          )}

          {splitMode && (
            <button
              type="button"
              onClick={onEditSplit}
              className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-md border border-[#6D28D9] bg-violet-50 px-3 py-2 text-start transition hover:bg-violet-100 active:bg-violet-200"
            >
              <span className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-wide text-[#6D28D9]">
                  Split Payment · Tap to edit
                </span>
                <span className="mt-0.5 block truncate text-xs font-semibold text-slate-700">
                  {splitBreakdown || "No amounts entered yet"}
                </span>
              </span>
              <span className={`shrink-0 text-xs font-bold ${splitRemaining === 0 ? "text-[#2E7D32]" : "text-[#DC2626]"}`}>
                {splitRemaining === 0 ? "Balanced" : money(splitRemaining)}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Transfer Table -- backend PUT /kot/{id}/table-transfer is
          waiter_or_admin, so waiter keeps this one (unlike Settle
          Bill/Cancel below) -- moving tables is a floor-service action,
          not money. */}
      {activeRole === "RESTAURANT" && hasActiveKot && currentTableId != null && (
        <button
          type="button"
          onClick={onTransferTable}
          className="h-11 w-full rounded-md bg-[#6D28D9] text-sm font-bold text-white transition hover:bg-[#5b21b6] active:bg-[#4c1d8f]"
        >
          TRANSFER TABLE
        </button>
      )}

      {showDeliverySlip && onPrintDeliverySlip && (
        <button
          type="button"
          onClick={onPrintDeliverySlip}
          className="h-11 w-full rounded-md bg-[#0369A1] text-sm font-bold text-white transition hover:bg-[#035182] active:bg-[#023d61]"
        >
          PRINT DELIVERY SLIP
        </button>
      )}

      {/* Settlement + kitchen, one row (2026-09-04, was 3 stacked rows --
          cost too much vertical space from the cart item list above it).
          Save/Print/EBill first (settlement), then KOT/KOT+Print
          (kitchen) when kotVisible -- up to 5 buttons, still h-11 so the
          44px touch target holds, just narrower each. Short labels here
          on purpose (no "Save &amp;" / "&amp;" spelled out) so 5 fit without
          wrapping. */}
      {!isWaiter && (
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={onSettleBill}
            disabled={!canSettleBill || settling || (splitMode && splitRemaining !== 0)}
            className="h-11 flex-1 rounded-md bg-[#2E7D32] text-[11px] font-bold uppercase text-white transition hover:bg-[#276b2a] active:bg-[#1f5a22] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {settling ? "Saving…" : "Save"}
          </button>
          <button
            type="button"
            onClick={onSettleBillAndPrint}
            disabled={!canSettleBill || settling || (splitMode && splitRemaining !== 0)}
            className="h-11 flex-1 rounded-md bg-[#2E7D32] text-[11px] font-bold uppercase text-white transition hover:bg-[#276b2a] active:bg-[#1f5a22] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Print
          </button>
          <button
            type="button"
            disabled
            title="Email delivery not set up yet -- needs a backend email/PDF endpoint"
            className="h-11 flex-1 cursor-not-allowed rounded-md bg-slate-100 text-[11px] font-bold uppercase text-slate-400"
          >
            EBill
          </button>
          {kotVisible && (
            <>
              <button
                type="button"
                onClick={onSendToKot}
                disabled={!canSendToKot || sending}
                className="h-11 flex-1 rounded-md bg-[#1565C0] text-[11px] font-bold uppercase text-white transition hover:bg-[#0d4e9e] active:bg-[#0a3d7d] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {sending ? "Sending…" : "KOT"}
              </button>
              <button
                type="button"
                onClick={onSendToKotAndPrint}
                disabled={!canSendToKot || sending}
                className="h-11 flex-1 rounded-md bg-[#1565C0] text-[11px] font-bold uppercase text-white transition hover:bg-[#0d4e9e] active:bg-[#0a3d7d] disabled:cursor-not-allowed disabled:opacity-50"
              >
                KOT+Print
              </button>
            </>
          )}
        </div>
      )}

      {/* Discard / Hold -- small, secondary. Relabelled from a big CANCEL
          block (2026-09-03). Discard's handler was fixed 2026-09-04 -- it
          no longer calls cancel_kot on already-sent KOTs, see onDiscard's
          doc comment above; Hold is unchanged. */}
      <div className="flex justify-center gap-3">
        <button
          type="button"
          onClick={onHold}
          className="h-11 rounded-md bg-[#F59E0B] px-4 text-[11px] font-bold uppercase text-white transition hover:bg-[#dc8c08] active:bg-[#c97d07]"
        >
          Hold
        </button>
        {!isWaiter && (
          <button
            type="button"
            onClick={onDiscard}
            className="h-11 rounded-md bg-[#DC2626] px-4 text-[11px] font-bold uppercase text-white transition hover:bg-[#c11f1f] active:bg-[#a91b1b]"
          >
            Discard
          </button>
        )}
      </div>
    </div>
  );
}
