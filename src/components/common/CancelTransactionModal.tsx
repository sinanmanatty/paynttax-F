import { useState, useEffect } from "react";
import { X, AlertTriangle, Ban, Loader2 } from "lucide-react";
import { backdropDismiss } from "../../utils/backdropDismiss";
import TouchButton from "./TouchButton";
import { currencyCode, numberLocale } from "../../utils/currency";
import { currencyDecimals, moneyDigits } from "../../utils/money";

export interface CancelTransactionModalItem {
  id?: string | number;
  voucherNo?: string;
  referenceNo?: string;
  partyName?: string;
  amount?: number | string;
  chequeNo?: string;
  chequeDate?: string;
  isReconciled?: boolean;
  currency?: string;
  sourceType?: string;
  voucherType?: string;
}

export interface CancelTransactionModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
  item: CancelTransactionModalItem | null;
  loading?: boolean;
  errorMessage?: string | null;
}

export default function CancelTransactionModal({
  open,
  onClose,
  onConfirm,
  item,
  loading = false,
  errorMessage = null,
}: CancelTransactionModalProps) {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (open) {
      setReason("");
      setTouched(false);
    }
  }, [open, item]);

  if (!open || !item) return null;

  const isReasonValid = reason.trim().length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!isReasonValid || loading) return;
    await onConfirm(reason.trim());
  };

  const formatAmount = (val: unknown) => {
    const num = Number(val ?? 0);
    return isNaN(num)
      ? (0).toFixed(currencyDecimals())
      : num.toLocaleString(numberLocale(), moneyDigits());
  };

  return (
    <div
      {...backdropDismiss(onClose)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
    >
      <div
        className="w-full max-w-lg rounded-xl bg-white shadow-2xl overflow-hidden border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between bg-gradient-to-r from-red-600 to-rose-700 px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <Ban className="h-5 w-5" />
            <h2 className="text-base font-semibold">Cancel Transaction</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/20 text-white hover:bg-white/30 transition disabled:opacity-50"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Summary Card */}
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-700 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="font-semibold text-slate-500 block">Voucher / Ref:</span>
                <span className="font-medium text-slate-900">{item.voucherNo || item.referenceNo || "-"}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-500 block">Party Name:</span>
                <span className="font-medium text-slate-900 truncate block">{item.partyName || "-"}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-500 block">Cheque No / Date:</span>
                <span className="font-medium text-slate-900">
                  {item.chequeNo || "-"} {item.chequeDate ? `(${item.chequeDate})` : ""}
                </span>
              </div>
              <div>
                <span className="font-semibold text-slate-500 block">Amount:</span>
                <span className="font-bold text-slate-900">
                  {formatAmount(item.amount)} {item.currency || currencyCode()}
                </span>
              </div>
            </div>
            {item.sourceType && (
              <div className="pt-1 border-t border-slate-200 text-[11px] text-slate-500 flex justify-between">
                <span>Type: <strong className="text-slate-700">{item.sourceType}</strong></span>
                {item.voucherType && <span>Voucher: <strong className="text-slate-700">{item.voucherType}</strong></span>}
              </div>
            )}
          </div>

          {/* Reconciled Warning */}
          {item.isReconciled && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <p className="font-semibold">Reconciled Bank Transaction</p>
                <p className="text-amber-800 text-[11px] mt-0.5">
                  This transaction has reconciled bank entries. Bank reconciliation must be un-reconciled before this transaction can be safely cancelled.
                </p>
              </div>
            </div>
          )}

          {/* Error Message Banner */}
          {errorMessage && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
              <div className="flex-1">
                <p className="font-semibold">Cancellation Refused</p>
                <p className="text-red-800 text-[11px] mt-0.5">{errorMessage}</p>
              </div>
            </div>
          )}

          {/* Cancellation Reason */}
          <div>
            <label htmlFor="cancel-reason" className="block text-xs font-semibold text-slate-700 mb-1">
              Cancellation Reason <span className="text-red-500">*</span>
            </label>
            <textarea
              id="cancel-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Please describe the reason for cancelling this cheque / transaction..."
              className={`w-full rounded-lg border px-3 py-2 text-xs focus:outline-none focus:ring-1 ${
                touched && !isReasonValid
                  ? "border-red-400 focus:border-red-500 focus:ring-red-500"
                  : "border-slate-300 focus:border-blue-500 focus:ring-blue-500"
              }`}
              disabled={loading}
              autoFocus
            />
            {touched && !isReasonValid && (
              <p className="text-[11px] text-red-600 mt-1">Cancellation reason is mandatory.</p>
            )}
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
            <TouchButton
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition"
            >
              Cancel
            </TouchButton>
            <TouchButton
              type="submit"
              disabled={loading || !isReasonValid}
              className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Cancelling...</span>
                </>
              ) : (
                <>
                  <Ban className="h-3.5 w-3.5" />
                  <span>Confirm Cancellation</span>
                </>
              )}
            </TouchButton>
          </div>
        </form>
      </div>
    </div>
  );
}
