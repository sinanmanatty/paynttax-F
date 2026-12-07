import React, { useState, useEffect } from "react";
import { CheckCircle2, AlertCircle, Loader2, X } from "lucide-react";
import { backdropDismiss } from "../../utils/backdropDismiss";
import { currencyCode, numberLocale } from "../../utils/currency";

export interface ClearChequeModalItem {
  id: string | number;
  rawId: number;
  chequeNo?: string;
  chequeDate?: string;
  partyName?: string;
  bankName?: string;
  bankId?: number;
  amount?: number | string;
  currency?: string;
  type?: "Received" | "Issued" | string;
  lifecycleStatus?: string;
  status?: string;
}

export interface ClearChequeModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (clearedDate: string) => Promise<void>;
  item: ClearChequeModalItem | null;
  loading?: boolean;
  errorMessage?: string | null;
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

export default function ClearChequeModal({
  open,
  onClose,
  onConfirm,
  item,
  loading = false,
  errorMessage = null,
}: ClearChequeModalProps) {
  const [clearedDate, setClearedDate] = useState(localToday());
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setClearedDate(localToday());
      setLocalError(null);
    }
  }, [open, item]);

  if (!open || !item) return null;

  const isReceived = item.type === "Received";
  const currency = item.currency || currencyCode();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clearedDate || loading) return;
    if (item.chequeDate && item.chequeDate > clearedDate) {
      setLocalError(`Cheque dated ${item.chequeDate} cannot be cleared before its cheque date (${clearedDate}).`);
      return;
    }
    setLocalError(null);
    await onConfirm(clearedDate);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-cheque-title"
      {...(!loading ? backdropDismiss(onClose) : {})}
    >
      <div className="flex w-full max-w-lg flex-col rounded-xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <CheckCircle2 size={20} />
            </div>
            <div>
              <h2 id="clear-cheque-title" className="text-base font-bold text-gray-900">
                Clear Cheque
              </h2>
              <p className="text-xs text-gray-500">
                Post dedicated GL clearance voucher (CCV) to update bank ledger
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-50"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-col space-y-4 p-6">
          {/* Read-only cheque details summary */}
          <div className="rounded-lg border border-gray-200 bg-gray-50/75 p-4 text-xs space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-gray-500">Cheque Number:</span>
                <p className="font-mono font-bold text-gray-900 mt-0.5 text-sm">
                  {item.chequeNo || "-"}
                </p>
              </div>
              <div>
                <span className="text-gray-500">Cheque Date:</span>
                <p className="font-semibold text-gray-900 mt-0.5">
                  {item.chequeDate || "-"}
                </p>
              </div>
              <div>
                <span className="text-gray-500">{isReceived ? "Customer:" : "Supplier:"}</span>
                <p className="font-medium text-gray-900 mt-0.5 truncate">
                  {item.partyName || "-"}
                </p>
              </div>
              <div>
                <span className="text-gray-500">Bank Account:</span>
                <p className="font-medium text-gray-900 mt-0.5 truncate">
                  {item.bankName || "-"}
                </p>
              </div>
              <div>
                <span className="text-gray-500">Cheque Type:</span>
                <p className="mt-0.5">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${
                      isReceived
                        ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                        : "bg-blue-50 text-blue-700 ring-blue-200"
                    }`}
                  >
                    {item.type || "-"}
                  </span>
                </p>
              </div>
              <div>
                <span className="text-gray-500">Amount (Read-only):</span>
                <p
                  className={`text-sm font-bold mt-0.5 ${
                    isReceived ? "text-emerald-700" : "text-blue-700"
                  }`}
                >
                  {formatMoney(item.amount)} {currency}
                </p>
              </div>
            </div>
          </div>

          {/* Clearance Date Picker */}
          <div>
            <label htmlFor="clearance-date" className="block text-xs font-semibold text-gray-700">
              Clearance Date <span className="text-rose-500">*</span>
            </label>
            <input
              id="clearance-date"
              type="date"
              value={clearedDate}
              onChange={(e) => setClearedDate(e.target.value)}
              disabled={loading}
              required
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-xs text-gray-900 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 disabled:bg-gray-100"
            />
            <p className="mt-1 text-[11px] text-gray-500">
              Actual date the cheque was credited/debited on your bank statement.
            </p>
          </div>

          {/* Accounting explanation badge */}
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900">
            <span className="font-semibold">GL Posting Effect:</span>
            <p className="mt-0.5 text-[11px] text-emerald-800">
              {isReceived
                ? "Dr Bank Ledger / Cr Cheques in Hand (clearing asset is settled to bank balance)."
                : "Dr Cheques Issued / Cr Bank Ledger (clearing liability is settled from bank balance)."}
            </p>
          </div>

          {/* Error Banner */}
          {(localError || errorMessage) && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <AlertCircle size={16} className="mt-0.5 shrink-0 text-rose-600" />
              <span>{localError || errorMessage}</span>
            </div>
          )}

          {/* Actions Footer */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !clearedDate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
            >
              {loading && <Loader2 size={14} className="animate-spin" />}
              {loading ? "Processing Clearance..." : "Confirm Clearance"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
