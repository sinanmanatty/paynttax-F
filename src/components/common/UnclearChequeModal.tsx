import React from "react";
import { RotateCcw, AlertTriangle, AlertCircle, Loader2, X } from "lucide-react";
import { backdropDismiss } from "../../utils/backdropDismiss";
import { currencyCode, numberLocale } from "../../utils/currency";

export interface UnclearChequeModalItem {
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
  clearedDate?: string;
}

export interface UnclearChequeModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  item: UnclearChequeModalItem | null;
  loading?: boolean;
  errorMessage?: string | null;
}

const formatMoney = (val: unknown) =>
  Number(val ?? 0).toLocaleString(numberLocale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export default function UnclearChequeModal({
  open,
  onClose,
  onConfirm,
  item,
  loading = false,
  errorMessage = null,
}: UnclearChequeModalProps) {
  if (!open || !item) return null;

  const isReceived = item.type === "Received";
  const currency = item.currency || currencyCode();

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    await onConfirm();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unclear-cheque-title"
      {...(!loading ? backdropDismiss(onClose) : {})}
    >
      <div className="flex w-full max-w-lg flex-col rounded-xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
              <RotateCcw size={20} />
            </div>
            <div>
              <h2 id="unclear-cheque-title" className="text-base font-bold text-gray-900">
                Un-clear Cheque
              </h2>
              <p className="text-xs text-gray-500">
                Reverse clearance voucher (CCV) and restore operational status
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
        <form onSubmit={handleConfirm} className="flex flex-col space-y-4 p-6">
          {/* Warning Banner */}
          <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" />
            <div className="space-y-1">
              <p className="font-semibold">Reversal of Cheque Clearance</p>
              <p className="text-amber-800 leading-relaxed">
                This will cancel the dedicated clearance voucher (CCV) and restore the cheque to its
                previous status ({isReceived ? "Deposited or In Hand" : "Presented or Issued"}).
                If the clearance has already been reconciled or belongs to a locked accounting period, the action will be blocked.
              </p>
            </div>
          </div>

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
              {item.clearedDate && (
                <div>
                  <span className="text-gray-500">Cleared On:</span>
                  <p className="font-semibold text-emerald-700 mt-0.5">
                    {item.clearedDate}
                  </p>
                </div>
              )}
              <div>
                <span className="text-gray-500">Current Status:</span>
                <p className="font-semibold text-gray-900 mt-0.5">
                  <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
                    Cleared
                  </span>
                </p>
              </div>
            </div>

            <div className="border-t border-gray-200 pt-3 flex items-center justify-between">
              <span className="font-medium text-gray-600">Cheque Amount:</span>
              <span className="text-base font-bold text-gray-900">
                {currency} {formatMoney(item.amount)}
              </span>
            </div>
          </div>

          {/* Error Message */}
          {errorMessage && (
            <div
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
              role="alert"
            >
              <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-600" />
              <div className="flex-1 font-medium">{errorMessage}</div>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 focus:outline-none disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-amber-700 focus:outline-none disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Un-clearing...</span>
                </>
              ) : (
                <>
                  <RotateCcw size={16} />
                  <span>Confirm Un-clear</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
