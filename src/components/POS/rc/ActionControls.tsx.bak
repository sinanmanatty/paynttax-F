import type { ActiveRole } from "../../../store/posOrderStore";
import { useAuthStore } from "../../../store/authStore";

export type PaymentMode = "CASH" | "BANK" | "CREDIT";
type BankOption = { id: number; name: string };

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
  onSendToKot: () => void;
  onSettleBill: () => void;
  onHold: () => void;
  onCancel: () => void;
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

const MODE_TABS: { key: PaymentMode; label: string; activeClass: string }[] = [
  { key: "CASH", label: "Cash", activeClass: "bg-[#2E7D32]" },
  { key: "BANK", label: "Bank", activeClass: "bg-[#0288D1]" },
  { key: "CREDIT", label: "Due", activeClass: "bg-[#D97706]" },
];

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
  onSendToKot,
  onSettleBill,
  onHold,
  onCancel,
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

  return (
    <div className="space-y-3 border-t border-[#E0E0E0] p-3">
      {!isWaiter && (
        <div>
          <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Payment Method
          </span>
          <div className="flex gap-2">
            {MODE_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => onPaymentModeChange(tab.key)}
                className={`h-9 flex-1 rounded-md text-xs font-bold uppercase tracking-wide transition ${
                  paymentMode === tab.key
                    ? `${tab.activeClass} text-white`
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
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
          {paymentMode === "CREDIT" && (
            <p className="mt-1.5 text-[11px] text-amber-700">
              Billed to customer's account — needs a real customer on the order.
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        {activeRole === "RESTAURANT" && (
          <button
            type="button"
            onClick={onSendToKot}
            disabled={!canSendToKot || sending}
            className="col-span-2 h-11 rounded-md bg-[#1565C0] text-sm font-bold text-white transition hover:bg-[#0d4e9e] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {sending ? "Sending…" : "SEND TO KOT (F10)"}
          </button>
        )}

        {/* Transfer Table -- backend PUT /kot/{id}/table-transfer is
            waiter_or_admin, so waiter keeps this one (unlike Settle
            Bill/Cancel above/below) -- moving tables is a floor-service
            action, not money. */}
        {activeRole === "RESTAURANT" && hasActiveKot && currentTableId != null && (
          <button
            type="button"
            onClick={onTransferTable}
            className="col-span-2 h-11 rounded-md bg-[#6D28D9] text-sm font-bold text-white transition hover:bg-[#5b21b6]"
          >
            TRANSFER TABLE
          </button>
        )}

        {showDeliverySlip && onPrintDeliverySlip && (
          <button
            type="button"
            onClick={onPrintDeliverySlip}
            className="col-span-2 h-11 rounded-md bg-[#0369A1] text-sm font-bold text-white transition hover:bg-[#035182]"
          >
            PRINT DELIVERY SLIP
          </button>
        )}

        {!isWaiter && (
          <button
            type="button"
            onClick={onSettleBill}
            disabled={!canSettleBill || settling}
            className="col-span-2 h-11 rounded-md bg-[#2E7D32] text-sm font-bold text-white transition hover:bg-[#276b2a] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {settling
              ? "Settling…"
              : activeRole === "CAFE"
                ? "SETTLE BILL (F12) — Pay & Send KOT"
                : "SETTLE BILL (F12)"}
          </button>
        )}

        <button
          type="button"
          onClick={onHold}
          className="h-11 rounded-md bg-[#F59E0B] text-sm font-bold text-white transition hover:bg-[#dc8c08]"
        >
          HOLD
        </button>
        {/* CANCEL hits the real cancel_kot endpoint (stock restore) once
            activeKotIds is non-empty, not just a local cart clear -- hidden
            for waiter per "block waiter" spec, same reasoning as Settle
            Bill/Payment Method above (backend also blocks it now, see
            utils/roleGuard.py::no_waiter_kitchen on cancel_kot_handler). */}
        {!isWaiter && (
          <button
            type="button"
            onClick={onCancel}
            className="h-11 rounded-md bg-[#DC2626] text-sm font-bold text-white transition hover:bg-[#c11f1f]"
          >
            CANCEL
          </button>
        )}
      </div>
    </div>
  );
}
