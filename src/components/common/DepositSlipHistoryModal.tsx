import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { CheckCircle2, Loader2 } from "lucide-react";
import {
  getDepositSlips,
  getDepositSlipById,
  voidDepositSlip,
  clearDepositSlipItems,
} from "../../services/accounting/chequeDepositService";
import { currencyCode, numberLocale } from "../../utils/currency";

interface DepositSlipSummary {
  id: number;
  slip_number: string;
  deposit_date: string;
  bank_id: number;
  bank_name: string;
  total_amount: number;
  cheque_count: number;
  status: string;
  remarks?: string;
  created_by?: string;
  created_at: string;
  voided_by?: string;
  voided_at?: string;
  void_reason?: string;
}

interface DepositSlipItem {
  id: number;
  source_type: string;
  source_id: number;
  cheque_number?: string;
  cheque_date?: string;
  amount: number;
  party_name?: string;
  status: string;
  cleared_date?: string;
  can_clear?: boolean;
}

interface DepositSlipDetail extends DepositSlipSummary {
  items: DepositSlipItem[];
}

interface DepositSlipHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  currency?: string;
  canVoid?: boolean;
  canClear?: boolean;
  onSlipVoided?: () => void;
}

const localToday = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatMoney = (val: unknown) =>
  Number(val ?? 0).toLocaleString(numberLocale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export default function DepositSlipHistoryModal({
  isOpen,
  onClose,
  currency = currencyCode(),
  canVoid = false,
  canClear = false,
  onSlipVoided,
}: DepositSlipHistoryModalProps) {
  const [slips, setSlips] = useState<DepositSlipSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedSlip, setSelectedSlip] = useState<DepositSlipDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Batch clearance state
  const [selectedReceiptIds, setSelectedReceiptIds] = useState<number[]>([]);
  const [batchClearanceDate, setBatchClearanceDate] = useState(localToday());
  const [batchClearing, setBatchClearing] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // Voiding state
  const [showVoidPrompt, setShowVoidPrompt] = useState(false);
  const [voidReason, setVoidReason] = useState("");
  const [voiding, setVoiding] = useState(false);

  const fetchSlips = async () => {
    setLoading(true);
    try {
      const res = await getDepositSlips();
      setSlips(res.data || []);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to load deposit slips");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchSlips();
      setSelectedSlip(null);
      setShowVoidPrompt(false);
      setVoidReason("");
      setSelectedReceiptIds([]);
      setBatchClearanceDate(localToday());
      setShowClearConfirm(false);
    }
  }, [isOpen]);

  const handleSelectSlip = async (slipId: number) => {
    setDetailLoading(true);
    setShowVoidPrompt(false);
    setVoidReason("");
    setSelectedReceiptIds([]);
    setBatchClearanceDate(localToday());
    setShowClearConfirm(false);
    try {
      const res = await getDepositSlipById(slipId);
      setSelectedSlip(res.data);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to load deposit slip details");
    } finally {
      setDetailLoading(false);
    }
  };

  const eligibleItems = (selectedSlip?.items || []).filter(
    (it) => it.can_clear && it.status !== "Cleared" && it.status !== "Voided"
  );
  const allSelected =
    eligibleItems.length > 0 &&
    eligibleItems.every((it) => selectedReceiptIds.includes(it.source_id));

  const handleToggleSelectAll = () => {
    if (allSelected) {
      setSelectedReceiptIds([]);
    } else {
      setSelectedReceiptIds(eligibleItems.map((it) => it.source_id));
    }
  };

  const handleToggleItem = (sourceId: number) => {
    setSelectedReceiptIds((prev) =>
      prev.includes(sourceId) ? prev.filter((id) => id !== sourceId) : [...prev, sourceId]
    );
  };

  const handleOpenClearConfirm = () => {
    if (!selectedSlip || selectedReceiptIds.length === 0 || !batchClearanceDate) return;
    setShowClearConfirm(true);
  };

  const handleConfirmBatchClear = async () => {
    if (!selectedSlip || selectedReceiptIds.length === 0) return;
    const selectedItems = (selectedSlip.items || []).filter((it: any) => selectedReceiptIds.includes(it.source_id));
    for (const it of selectedItems) {
      if (it.cheque_date && it.cheque_date > batchClearanceDate) {
        toast.error(`Cheque ${it.cheque_number || ""} dated ${it.cheque_date} cannot be cleared before its cheque date (${batchClearanceDate}).`);
        return;
      }
    }
    setBatchClearing(true);
    try {
      const res = await clearDepositSlipItems(
        selectedSlip.id,
        selectedReceiptIds,
        batchClearanceDate
      );
      toast.success(res?.message || `Successfully cleared ${selectedReceiptIds.length} cheque(s)`);
      setSelectedReceiptIds([]);
      setShowClearConfirm(false);
      await handleSelectSlip(selectedSlip.id);
      await fetchSlips();
      if (onSlipVoided) onSlipVoided();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || err?.message || "Failed to clear selected cheques");
    } finally {
      setBatchClearing(false);
    }
  };

  const handleConfirmVoid = async () => {
    if (!selectedSlip) return;
    const reason = voidReason.trim();
    if (!reason) {
      toast.error("Please provide a reason for voiding this deposit slip");
      return;
    }
    setVoiding(true);
    try {
      await voidDepositSlip(selectedSlip.id, reason);
      toast.success(`Deposit slip ${selectedSlip.slip_number} voided successfully`);
      setShowVoidPrompt(false);
      setVoidReason("");
      // Refresh detail and list
      await handleSelectSlip(selectedSlip.id);
      await fetchSlips();
      if (onSlipVoided) onSlipVoided();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to void deposit slip");
    } finally {
      setVoiding(false);
    }
  };

  const handlePrintSlip = () => {
    window.print();
  };

  if (!isOpen) return null;

  const isSlipEligibleForClearance =
    selectedSlip?.status === "Deposited" || selectedSlip?.status === "Partially Cleared";
  const showClearanceToolbar = canClear && isSlipEligibleForClearance && eligibleItems.length > 0;
  const hasClearedItems = (selectedSlip?.items || []).some((it) => it.status === "Cleared");
  const selectedTotalAmount = (selectedSlip?.items || [])
    .filter((it) => selectedReceiptIds.includes(it.source_id))
    .reduce((sum, it) => sum + (Number(it.amount) || 0), 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Deposit Slip History"
    >
      <div className="flex h-[90vh] max-h-[800px] w-full max-w-5xl flex-col rounded-xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Bank Deposit Slip History</h2>
            <p className="text-xs text-gray-500">
              View, inspect, print, clear cheques and manage physical bank deposit slips
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Content body: 2-column layout */}
        <div className="flex flex-1 overflow-hidden">
          {/* Left: List of slips */}
          <div className="w-1/3 border-r border-gray-200 overflow-y-auto p-4 space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">
              Deposit Slips ({slips.length})
            </h3>
            {loading && <p className="text-sm text-gray-400 py-4 text-center">Loading slips...</p>}
            {!loading && slips.length === 0 && (
              <p className="text-sm text-gray-400 py-4 text-center">No deposit slips found.</p>
            )}
            {slips.map((s) => {
              const isSelected = selectedSlip?.id === s.id;
              const isVoided = s.status === "Voided";
              return (
                <div
                  key={s.id}
                  onClick={() => handleSelectSlip(s.id)}
                  className={`cursor-pointer rounded-lg border p-3 transition ${
                    isSelected
                      ? "border-emerald-500 bg-emerald-50/50 shadow-sm"
                      : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-gray-900">{s.slip_number}</span>
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        isVoided
                          ? "bg-rose-100 text-rose-700"
                          : s.status === "Partially Cleared"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {s.status}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-gray-600">{s.bank_name}</div>
                  <div className="mt-1 flex items-center justify-between text-xs text-gray-500">
                    <span>{s.deposit_date}</span>
                    <span className="font-semibold text-gray-800">
                      {formatMoney(s.total_amount)}{" "}
                      {currency}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-gray-400">
                    {s.cheque_count} cheque{s.cheque_count !== 1 ? "s" : ""}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right: Slip detail view */}
          <div className="w-2/3 flex flex-col overflow-y-auto p-6">
            {detailLoading && (
              <div className="flex flex-1 items-center justify-center text-sm text-gray-400">
                Loading details...
              </div>
            )}
            {!detailLoading && !selectedSlip && (
              <div className="flex flex-1 items-center justify-center text-sm text-gray-400">
                Select a deposit slip from the left to view its details.
              </div>
            )}
            {!detailLoading && selectedSlip && (
              <div className="space-y-6 printable-slip">
                {/* Status banner if voided */}
                {selectedSlip.status === "Voided" && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
                    <div className="font-bold uppercase tracking-wider text-rose-700">
                      Deposit Slip Voided
                    </div>
                    <div className="mt-1">
                      <span className="font-medium">Voided by:</span>{" "}
                      {selectedSlip.voided_by || "-"} on{" "}
                      {selectedSlip.voided_at ? selectedSlip.voided_at.slice(0, 10) : "-"}
                    </div>
                    {selectedSlip.void_reason && (
                      <div className="mt-1">
                        <span className="font-medium">Reason:</span> {selectedSlip.void_reason}
                      </div>
                    )}
                    <div className="mt-1 text-[11px] text-rose-600">
                      Cheques have been restored to &quot;In Hand&quot; status.
                    </div>
                  </div>
                )}

                {/* Slip header metadata */}
                <div className="grid grid-cols-2 gap-4 rounded-lg bg-gray-50 p-4 text-xs">
                  <div>
                    <span className="text-gray-500">Slip Number:</span>
                    <p className="font-bold text-gray-900 text-sm mt-0.5">
                      {selectedSlip.slip_number}
                    </p>
                  </div>
                  <div>
                    <span className="text-gray-500">Deposit Date:</span>
                    <p className="font-semibold text-gray-900 mt-0.5">
                      {selectedSlip.deposit_date}
                    </p>
                  </div>
                  <div>
                    <span className="text-gray-500">Receiving Bank:</span>
                    <p className="font-semibold text-gray-900 mt-0.5">
                      {selectedSlip.bank_name}
                    </p>
                  </div>
                  <div>
                    <span className="text-gray-500">Total Deposited:</span>
                    <p className="font-bold text-emerald-800 text-sm mt-0.5">
                      {formatMoney(selectedSlip.total_amount)}{" "}
                      {currency}
                    </p>
                  </div>
                  <div>
                    <span className="text-gray-500">Created By:</span>
                    <p className="font-medium text-gray-800 mt-0.5">
                      {selectedSlip.created_by || "-"} ({selectedSlip.created_at?.slice(0, 10)})
                    </p>
                  </div>
                  <div>
                    <span className="text-gray-500">Remarks:</span>
                    <p className="font-medium text-gray-800 mt-0.5">
                      {selectedSlip.remarks || "-"}
                    </p>
                  </div>
                </div>

                {/* Included cheques section */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Included Cheques ({selectedSlip.items?.length || 0})
                    </h4>
                  </div>

                  {/* Batch Clearance Toolbar */}
                  {showClearanceToolbar && (
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/60 p-2.5">
                      <div className="flex items-center gap-3">
                        <label className="flex items-center gap-1.5 text-xs font-medium text-gray-700 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={allSelected}
                            onChange={handleToggleSelectAll}
                            disabled={batchClearing}
                            className="h-4 w-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                          />
                          <span>Select All Eligible ({eligibleItems.length})</span>
                        </label>
                        {selectedReceiptIds.length > 0 && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                            {selectedReceiptIds.length} selected
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-1.5 text-xs text-gray-600">
                          <span>Clearance Date:</span>
                          <input
                            type="date"
                            value={batchClearanceDate}
                            max={localToday()}
                            onChange={(e) => setBatchClearanceDate(e.target.value)}
                            disabled={batchClearing}
                            className="rounded border border-gray-300 px-2 py-1 text-xs text-gray-900 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={handleOpenClearConfirm}
                          disabled={batchClearing || selectedReceiptIds.length === 0 || !batchClearanceDate}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 focus:outline-none disabled:opacity-50"
                        >
                          <CheckCircle2 size={14} />
                          <span>Clear Selected ({selectedReceiptIds.length})</span>
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="overflow-x-auto rounded-lg border border-gray-200">
                    <table className="rt-cards w-full text-left text-xs text-gray-700">
                      <thead className="bg-gray-100 text-[11px] font-semibold uppercase text-gray-600">
                        <tr>
                          {showClearanceToolbar && (
                            <th className="w-8 px-3 py-2 text-center">
                              <input
                                type="checkbox"
                                checked={allSelected}
                                onChange={handleToggleSelectAll}
                                disabled={batchClearing}
                                aria-label="Select all eligible cheques"
                                className="h-3.5 w-3.5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                              />
                            </th>
                          )}
                          <th className="px-3 py-2">#</th>
                          <th className="px-3 py-2">Cheque No</th>
                          <th className="px-3 py-2">Cheque Date</th>
                          <th className="px-3 py-2">Party Name</th>
                          <th className="px-3 py-2 text-right">Amount</th>
                          <th className="px-3 py-2">Status</th>
                          <th className="px-3 py-2">Cleared Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {(selectedSlip.items || []).map((it, idx) => {
                          const isEligible = Boolean(
                            it.can_clear && it.status !== "Cleared" && it.status !== "Voided"
                          );
                          const isSelected = selectedReceiptIds.includes(it.source_id);
                          const isCleared = it.status === "Cleared";
                          return (
                            <tr key={it.id} className="hover:bg-gray-50">
                              {showClearanceToolbar && (
                                <td className="w-8 px-3 py-2 text-center">
                                  {isEligible ? (
                                    <input
                                      type="checkbox"
                                      checked={isSelected}
                                      onChange={() => handleToggleItem(it.source_id)}
                                      disabled={batchClearing}
                                      aria-label={`Select cheque ${it.cheque_number}`}
                                      className="h-3.5 w-3.5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                                    />
                                  ) : (
                                    <span className="text-gray-300">-</span>
                                  )}
                                </td>
                              )}
                              <td className="px-3 py-2 text-gray-400">{idx + 1}</td>
                              <td className="px-3 py-2 font-mono font-medium text-gray-900">
                                {it.cheque_number || "-"}
                              </td>
                              <td className="px-3 py-2">{it.cheque_date || "-"}</td>
                              <td className="px-3 py-2">{it.party_name || "-"}</td>
                              <td className="px-3 py-2 text-right font-semibold text-gray-900">
                                {formatMoney(it.amount)}
                              </td>
                              <td className="px-3 py-2">
                                <span
                                  className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    isCleared
                                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                                      : it.status === "Voided"
                                      ? "bg-rose-100 text-rose-700 ring-1 ring-rose-200"
                                      : "bg-amber-50 text-amber-800 ring-1 ring-amber-300"
                                  }`}
                                >
                                  {it.status}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-gray-600">
                                {it.cleared_date ? (
                                  <span className="font-medium text-emerald-700">
                                    {it.cleared_date}
                                  </span>
                                ) : (
                                  "-"
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Void Prompt Input */}
                {showVoidPrompt && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 space-y-3">
                    <div className="text-xs font-bold text-amber-900">
                      Void Bank Deposit Slip {selectedSlip.slip_number}
                    </div>
                    <p className="text-xs text-amber-800">
                      Voiding this slip will restore all attached cheques to &quot;In Hand&quot; status
                      so they can be deposited again. Please enter a mandatory void reason:
                    </p>
                    <textarea
                      value={voidReason}
                      onChange={(e) => setVoidReason(e.target.value)}
                      placeholder="e.g. Cheque omitted, wrong bank selected, duplicate deposit slip..."
                      className="w-full rounded border border-amber-300 p-2 text-xs focus:outline-none focus:ring-1 focus:ring-amber-500"
                      rows={2}
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => setShowVoidPrompt(false)}
                        className="rounded px-3 py-1 text-xs text-gray-600 hover:bg-amber-100"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleConfirmVoid}
                        disabled={voiding || !voidReason.trim()}
                        className="rounded bg-rose-600 px-3 py-1 text-xs font-semibold text-white shadow-sm hover:bg-rose-700 disabled:opacity-50"
                      >
                        {voiding ? "Voiding..." : "Confirm Void"}
                      </button>
                    </div>
                  </div>
                )}

                {/* Cleared cheques notice if voiding is not allowed */}
                {hasClearedItems &&
                  (selectedSlip.status === "Deposited" || selectedSlip.status === "Partially Cleared") &&
                  canVoid && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                      <span className="font-semibold">Notice:</span> This deposit slip contains cleared
                      cheques and cannot be voided. To void the deposit slip, un-clear the cleared
                      cheques first.
                    </div>
                  )}

                {/* Actions row: Print & Void buttons */}
                <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                  <button
                    onClick={handlePrintSlip}
                    className="flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 shadow-sm hover:bg-gray-50"
                  >
                    <span>🖨️</span> Print Slip
                  </button>

                  {selectedSlip.status === "Deposited" &&
                    canVoid &&
                    !hasClearedItems &&
                    !showVoidPrompt && (
                      <button
                        onClick={() => setShowVoidPrompt(true)}
                        className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        Void Deposit Slip
                      </button>
                    )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Batch Clearance Confirmation Dialog */}
        {showClearConfirm && selectedSlip && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-batch-clearance-title"
          >
            <div className="flex w-full max-w-md flex-col rounded-xl bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-center gap-2.5 border-b border-gray-100 pb-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <h3 id="confirm-batch-clearance-title" className="text-sm font-bold text-gray-900">
                    Confirm Batch Clearance
                  </h3>
                  <p className="text-xs text-gray-500">
                    Deposit Slip: {selectedSlip.slip_number}
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-emerald-100 bg-emerald-50/50 p-3.5 text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-600">Cheques to Clear:</span>
                  <span className="font-bold text-gray-900">
                    {selectedReceiptIds.length} cheque{selectedReceiptIds.length !== 1 ? "s" : ""}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Total Selected Amount:</span>
                  <span className="font-bold text-emerald-800">
                    {currency} {formatMoney(selectedTotalAmount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Clearance Date:</span>
                  <span className="font-semibold text-gray-900">{batchClearanceDate}</span>
                </div>
              </div>

              <p className="text-xs text-gray-500">
                This will create dedicated clearance vouchers (CCV) for all selected cheques and update bank ledger balances.
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowClearConfirm(false)}
                  disabled={batchClearing}
                  className="rounded-lg border border-gray-300 px-3.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmBatchClear}
                  disabled={batchClearing}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                >
                  {batchClearing ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Clearing...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={14} />
                      <span>Confirm Batch Clearance</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
