import { useRetryKey } from "../../../utils/retryKey";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import CommonModal from "../CommonModal";
import {
  openShift,
  closeShift,
  addCashMovement,
  type ShiftDetail,
} from "../../../services/billing/shiftService";
import { getAllLedgers } from "../../../services/creations/ledgerService";
import { getAccountGroups } from "../../../services/creations/accountGroupService";
import Select from "../../common/Select";
import { currencySign, formatMoney } from "../../../utils/currency";
import { moneyStep, roundNearest } from "../../../utils/money";

// A payout must be charged to an Expense-type ledger (Chart of Accounts) --
// same "which groups count as Expense" rule the backend enforces in
// ShiftRepository._resolve_expense_ledger, mirrored here purely so the
// dropdown only ever offers valid choices (the backend still re-validates,
// this is not the source of truth).
type ExpenseLedgerOption = { id: number; name: string };

const money = (n: number) => `${currencySign()}${formatMoney(roundNearest(n || 0))}`;

type View = "open" | "manage" | "close";

type Props = {
  open: boolean;
  onClose: () => void;
  currentShift: ShiftDetail | null;
  // Refetch GET /shifts/current on the parent so currentShift stays in
  // sync after every open/close/movement -- this modal never mutates
  // that prop directly, same "server is the source of truth" pattern as
  // loadTodayKots() in RestaurantCafePOS.tsx.
  onShiftChanged: () => void | Promise<void>;
};

export default function ShiftModal({ open, onClose, currentShift, onShiftChanged }: Props) {
  const [view, setView] = useState<View>("manage");
  const [submitting, setSubmitting] = useState(false);
  const sendWithRetryKey = useRetryKey();

  // Open-shift form
  const [openingFloat, setOpeningFloat] = useState("");
  const [openNotes, setOpenNotes] = useState("");

  // Cash movement form
  const [moveType, setMoveType] = useState<"payout" | "payin">("payout");
  const [moveAmount, setMoveAmount] = useState("");
  const [moveReason, setMoveReason] = useState("");
  const [moveExpenseAccountId, setMoveExpenseAccountId] = useState("");
  const [expenseLedgers, setExpenseLedgers] = useState<ExpenseLedgerOption[]>([]);

  // Expense ledgers only needed once, when the drawer's Payout/Pay-in form
  // is actually visible (not on the Open Shift / Close Shift views).
  useEffect(() => {
    if (!open || !currentShift || currentShift.status !== "open") return;
    let cancelled = false;
    (async () => {
      try {
        const [ledgerRes, groupRes] = await Promise.all([getAllLedgers(), getAccountGroups()]);
        const ledgers = ledgerRes?.data?.data ?? ledgerRes?.data ?? [];
        const groups = groupRes?.data?.data ?? groupRes?.data ?? [];
        const expenseGroupNames = new Set(
          groups
            .filter((g: any) => (g.account_type || "").trim().toUpperCase() === "EXPENSE")
            .map((g: any) => (g.name || "").trim().toUpperCase()),
        );
        const options = ledgers
          .filter((l: any) => expenseGroupNames.has((l.account_group || "").trim().toUpperCase()))
          .map((l: any) => ({ id: l.id, name: l.ledger_name }));
        if (!cancelled) setExpenseLedgers(options);
      } catch {
        // Non-fatal -- the Add button below just stays disabled (no
        // options to pick) if this fails; the rest of the modal still works.
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, currentShift?.status]);

  // Close-shift form
  const [closingCounted, setClosingCounted] = useState("");
  const [closeNotes, setCloseNotes] = useState("");

  const resetTransientState = () => {
    setView("manage");
    setOpeningFloat("");
    setOpenNotes("");
    setMoveType("payout");
    setMoveAmount("");
    setMoveReason("");
    setMoveExpenseAccountId("");
    setClosingCounted("");
    setCloseNotes("");
  };

  const handleClose = () => {
    if (submitting) return;
    resetTransientState();
    onClose();
  };

  const handleOpenShift = async () => {
    const float = parseFloat(openingFloat);
    if (isNaN(float) || float < 0) {
      toast.error("Enter a valid opening float");
      return;
    }
    setSubmitting(true);
    try {
      await openShift({ opening_float: float, notes: openNotes || undefined });
      toast.success("Shift opened");
      setOpeningFloat("");
      setOpenNotes("");
      await onShiftChanged();
      setView("manage");
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.response?.data?.detail || "Failed to open shift");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddMovement = async () => {
    if (!currentShift) return;
    const amount = parseFloat(moveAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error("Enter a valid amount");
      return;
    }
    if (moveType === "payout" && !moveExpenseAccountId) {
      toast.error("Pick an Expense Category for this payout");
      return;
    }
    setSubmitting(true);
    try {
      const movement = {
        type: moveType,
        amount,
        reason: moveReason || undefined,
        expense_account_id: moveType === "payout" ? Number(moveExpenseAccountId) : undefined,
      };
      await sendWithRetryKey(movement, (body) => addCashMovement(currentShift.id, body), currentShift.id);
      toast.success(moveType === "payout" ? "Payout recorded" : "Pay-in recorded");
      setMoveAmount("");
      setMoveReason("");
      setMoveExpenseAccountId("");
      await onShiftChanged();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.response?.data?.detail || "Failed to record movement");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseShift = async () => {
    if (!currentShift) return;
    const counted = parseFloat(closingCounted);
    if (isNaN(counted) || counted < 0) {
      toast.error("Enter a valid closing count");
      return;
    }
    setSubmitting(true);
    try {
      await closeShift(currentShift.id, { closing_counted: counted, notes: closeNotes || undefined });
      toast.success("Shift closed");
      resetTransientState();
      await onShiftChanged();
      onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.response?.data?.detail || "Failed to close shift");
    } finally {
      setSubmitting(false);
    }
  };

  // Preview variance live as the cashier types their count, before they
  // actually confirm -- mirrors the backend's counted - expected math in
  // ShiftRepository.close_shift so what they see here matches what gets
  // saved.
  const expected = currentShift?.running_expected_cash ?? 0;
  const countedPreview = parseFloat(closingCounted);
  const variancePreview = isNaN(countedPreview) ? null : roundNearest(countedPreview - expected);

  const noShiftOpen = !currentShift || currentShift.status !== "open";

  return (
    <CommonModal
      open={open}
      onClose={handleClose}
      title={noShiftOpen ? "Open Shift" : view === "close" ? "Close Shift · Z-Report" : "Shift & Cash Drawer"}
      width="max-w-md"
    >
      {noShiftOpen ? (
        <div className="space-y-3">
          <p className="text-xs text-slate-500">
            No shift is currently open. Enter your starting cash float to open the drawer before taking cash
            payments.
          </p>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Opening Float</label>
            <input
              type="number"
              min="0"
              step={moneyStep()}
              inputMode="decimal"
              placeholder="0.00"
              value={openingFloat}
              onChange={(e) => setOpeningFloat(e.target.value)}
              className="h-11 w-full rounded-md border border-[#E0E0E0] px-3 text-sm outline-none focus:border-[#0D47A1]"
              autoFocus
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Notes (optional)</label>
            <input
              type="text"
              value={openNotes}
              onChange={(e) => setOpenNotes(e.target.value)}
              className="h-11 w-full rounded-md border border-[#E0E0E0] px-3 text-sm outline-none focus:border-[#0D47A1]"
            />
          </div>
          <button
            type="button"
            onClick={handleOpenShift}
            disabled={submitting}
            className="h-11 w-full rounded-md bg-[#2E7D32] text-sm font-bold text-white transition hover:bg-[#256428] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Opening…" : "Open Shift"}
          </button>
        </div>
      ) : view === "close" ? (
        <div className="space-y-3">
          <div className="rounded-md bg-slate-50 px-3 py-2 text-xs">
            <div className="flex items-center justify-between py-0.5">
              <span className="text-slate-500">Opening Float</span>
              <span className="font-semibold text-[#081b3f]">{money(currentShift.opening_float)}</span>
            </div>
            <div className="flex items-center justify-between py-0.5">
              <span className="text-slate-500">Expected Cash</span>
              <span className="font-semibold text-[#081b3f]">{money(expected)}</span>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Final Drawer Count</label>
            <input
              type="number"
              min="0"
              step={moneyStep()}
              inputMode="decimal"
              placeholder="0.00"
              value={closingCounted}
              onChange={(e) => setClosingCounted(e.target.value)}
              className="h-11 w-full rounded-md border border-[#E0E0E0] px-3 text-sm outline-none focus:border-[#0D47A1]"
              autoFocus
            />
          </div>

          {variancePreview !== null && (
            <div className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 text-xs font-bold">
              <span className="text-slate-500">Variance</span>
              <span className={variancePreview === 0 ? "text-[#2E7D32]" : "text-[#DC2626]"}>
                {variancePreview === 0
                  ? "Balanced"
                  : `${variancePreview > 0 ? "Over" : "Short"} ${money(Math.abs(variancePreview))}`}
              </span>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Notes (optional)</label>
            <input
              type="text"
              value={closeNotes}
              onChange={(e) => setCloseNotes(e.target.value)}
              className="h-11 w-full rounded-md border border-[#E0E0E0] px-3 text-sm outline-none focus:border-[#0D47A1]"
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setView("manage")}
              disabled={submitting}
              className="h-11 flex-1 rounded-md border border-[#E0E0E0] text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleCloseShift}
              disabled={submitting || !closingCounted}
              className="h-11 flex-1 rounded-md bg-[#DC2626] text-sm font-bold text-white transition hover:bg-[#b91c1c] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Closing…" : "Confirm & Lock Shift"}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-md bg-slate-50 px-3 py-2 text-xs">
            <div className="flex items-center justify-between py-0.5">
              <span className="text-slate-500">Opening Float</span>
              <span className="font-semibold text-[#081b3f]">{money(currentShift.opening_float)}</span>
            </div>
            <div className="flex items-center justify-between py-0.5">
              <span className="text-slate-500">Running Expected Cash</span>
              <span className="font-semibold text-[#081b3f]">{money(expected)}</span>
            </div>
            <div className="flex items-center justify-between py-0.5">
              <span className="text-slate-500">Opened</span>
              <span className="font-semibold text-[#081b3f]">
                {new Date(currentShift.opened_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setMoveType("payout")}
                className={`h-9 flex-1 rounded-md border text-xs font-bold uppercase transition ${
                  moveType === "payout"
                    ? "border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]"
                    : "border-[#E0E0E0] text-slate-500 hover:bg-slate-50"
                }`}
              >
                Payout
              </button>
              <button
                type="button"
                onClick={() => setMoveType("payin")}
                className={`h-9 flex-1 rounded-md border text-xs font-bold uppercase transition ${
                  moveType === "payin"
                    ? "border-[#2E7D32] bg-[#F0FDF4] text-[#2E7D32]"
                    : "border-[#E0E0E0] text-slate-500 hover:bg-slate-50"
                }`}
              >
                Pay-in
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="0"
                step={moneyStep()}
                inputMode="decimal"
                placeholder="Amount"
                value={moveAmount}
                onChange={(e) => setMoveAmount(e.target.value)}
                className="h-11 w-28 shrink-0 rounded-md border border-[#E0E0E0] px-3 text-sm outline-none focus:border-[#0D47A1]"
              />
              <input
                type="text"
                placeholder="Reason (optional)"
                value={moveReason}
                onChange={(e) => setMoveReason(e.target.value)}
                className="h-11 w-full rounded-md border border-[#E0E0E0] px-3 text-sm outline-none focus:border-[#0D47A1]"
              />
              <button
                type="button"
                onClick={handleAddMovement}
                disabled={submitting || !moveAmount || (moveType === "payout" && !moveExpenseAccountId)}
                className="h-11 shrink-0 rounded-md bg-[#0D47A1] px-3 text-xs font-bold text-white transition hover:bg-[#0a3a82] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Add
              </button>
            </div>

            {moveType === "payout" && (
              <Select
                value={moveExpenseAccountId}
                onChange={(e) => setMoveExpenseAccountId(e.target.value)}
                className="h-11 w-full rounded-md border border-[#E0E0E0] px-3 text-sm outline-none focus:border-[#0D47A1]"
              >
                <option value="">Expense Category…</option>
                {expenseLedgers.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </Select>
            )}
          </div>

          {currentShift.cash_movements.length > 0 && (
            <div className="max-h-40 space-y-1 overflow-y-auto rounded-md border border-[#E0E0E0] p-2">
              {currentShift.cash_movements.map((m) => (
                <div key={m.id} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                        m.type === "payout" ? "bg-[#FEF2F2] text-[#DC2626]" : "bg-[#F0FDF4] text-[#2E7D32]"
                      }`}
                    >
                      {m.type}
                    </span>
                    {m.reason || "—"}
                  </span>
                  <span className="font-semibold text-[#081b3f]">{money(m.amount)}</span>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => setView("close")}
            className="h-11 w-full rounded-md border border-[#DC2626] text-sm font-bold text-[#DC2626] transition hover:bg-[#FEF2F2]"
          >
            Close Shift · Z-Report
          </button>
        </div>
      )}
    </CommonModal>
  );
}
