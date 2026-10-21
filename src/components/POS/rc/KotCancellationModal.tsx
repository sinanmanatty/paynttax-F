import { useEffect, useState } from "react";
import CommonModal from "../CommonModal";
import { AlertTriangle } from "lucide-react";

interface KotCancellationModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  targetDescription: string;
  isItemVoid?: boolean;
  onConfirm: (reason: string) => Promise<void> | void;
  confirmLoading?: boolean;
}

const QUICK_REASONS = [
  "Customer Changed Mind",
  "Wrong Item Punched",
  "Kitchen Unavailable",
  "Order Delayed",
  "Table Left",
];

export default function KotCancellationModal({
  open,
  onClose,
  title,
  targetDescription,
  isItemVoid = false,
  onConfirm,
  confirmLoading = false,
}: KotCancellationModalProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setReason("");
      setError("");
    }
  }, [open]);

  const handleConfirm = async () => {
    const trimmed = reason.trim();
    if (!trimmed) {
      setError("Please specify a reason for cancellation.");
      return;
    }
    setError("");
    await onConfirm(trimmed);
  };

  return (
    <CommonModal open={open} onClose={onClose} title={title} width="max-w-md">
      <div className="space-y-4">
        {/* Warning banner */}
        <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 shrink-0 text-red-600" size={18} />
          <div className="space-y-1">
            <p className="font-semibold">
              {isItemVoid ? "Void Kitchen Item" : "Cancel Kitchen Order Ticket"}
            </p>
            <p className="text-xs text-red-700 leading-relaxed">
              Target: <span className="font-medium underline">{targetDescription}</span>.
              This action will mark the {isItemVoid ? "item" : "KOT"} cancelled,
              exclude it from sales billing, and restore deducted inventory stock.
            </p>
          </div>
        </div>

        {/* Quick Reasons */}
        <div>
          <label className="block text-xs font-semibold uppercase text-slate-500 mb-1.5">
            Quick Reasons
          </label>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_REASONS.map((qr) => (
              <button
                key={qr}
                type="button"
                onClick={() => {
                  setReason(qr);
                  setError("");
                }}
                className={`rounded border px-2 py-1 text-xs transition ${
                  reason === qr
                    ? "border-red-500 bg-red-50 text-red-700 font-medium"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {qr}
              </button>
            ))}
          </div>
        </div>

        {/* Reason textarea */}
        <div>
          <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
            Cancellation Reason <span className="text-red-500">*</span>
          </label>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError("");
            }}
            placeholder="Describe the reason for cancellation..."
            className="w-full resize-none rounded-md border border-slate-300 p-2 text-sm text-slate-800 placeholder-slate-400 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
          />
          {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            disabled={confirmLoading}
            className="rounded-md border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            Keep {isItemVoid ? "Item" : "KOT"}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={confirmLoading}
            className="flex items-center gap-1.5 rounded-md bg-red-600 px-4 py-2 text-xs font-bold uppercase tracking-wide text-white hover:bg-red-700 disabled:opacity-50"
          >
            {confirmLoading ? "Processing…" : isItemVoid ? "Confirm Void" : "Confirm Cancel"}
          </button>
        </div>
      </div>
    </CommonModal>
  );
}
