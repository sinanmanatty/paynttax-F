import { useEffect } from "react";
import { createPortal } from "react-dom";
import { CheckCircle, X } from "lucide-react";
import { backdropDismiss } from "../../utils/backdropDismiss";

type Props = {
  open: boolean;
  title?: string;
  message?: unknown;
  onClose: () => void;
  onConfirm: () => void;
  // Disables both buttons and shows a busy label on "Yes" while the
  // caller's onConfirm is in flight — previously there was no way to
  // signal this, so a slow request + a second click could double-submit.
  confirmLoading?: boolean;

  // ── Success toast props (optional) ───────────────────────────────────────
  successOpen?: boolean;
  successMessage?: string;
  successDuration?: number;
  onSuccessClose?: () => void;
};

export default function DeleteConfirmPopup({
  open,
  title = "Delete",
  message = "Are you sure?",
  onClose,
  onConfirm,
  confirmLoading = false,
  successOpen = false,
  successMessage = "Saved successfully!",
  successDuration = 3000,
  onSuccessClose,
}: Props) {
  const formatMessage = (value: unknown): string => {
    if (value === null || value === undefined || value === "") return "Something went wrong";
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      return String(value);
    }
    if (Array.isArray(value)) {
      return value.map(formatMessage).join(", ");
    }
    if (typeof value === "object") {
      const detail = value as { msg?: unknown; message?: unknown; detail?: unknown };
      if (detail.msg) return formatMessage(detail.msg);
      if (detail.message) return formatMessage(detail.message);
      if (detail.detail) return formatMessage(detail.detail);
      return JSON.stringify(value);
    }
    return "Something went wrong";
  };

  const displayMessage = formatMessage(message);
  // A box that only reports an error asks nothing: one "OK", not "Cancel / Yes".
  const isError = title === "Error";

  // Lock body scroll when open
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  // Auto-close success toast
  useEffect(() => {
    if (!successOpen) return;
    const timer = setTimeout(() => onSuccessClose?.(), successDuration);
    return () => clearTimeout(timer);
  }, [successOpen, successDuration, onSuccessClose]);

  // The confirm/error dialog is rendered into document.body, above the right
  // drawer (RightDrawer: overlay z-40, panel z-50, also portalled to body).
  // Rendered inline it sat inside the page's stacking context and, below
  // ~1280px where the centred dialog overlaps the drawer, the drawer covered
  // it, so "Yes" could not be clicked.
  const confirmDialog = open ? (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-60 flex items-center justify-center bg-black/40 p-3 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" className="max-h-[calc(100dvh-1.5rem)] w-full max-w-[350px] space-y-4 overflow-y-auto rounded-xl bg-white p-5">
        <h2 className="text-lg font-semibold">{title}</h2>

        <p className="text-sm text-gray-500">{displayMessage}</p>

        <div className="flex justify-end gap-3">
          {!isError && (
            <button
              onClick={onClose}
              disabled={confirmLoading}
              className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>
          )}
          <button
            onClick={onConfirm}
            disabled={confirmLoading}
            className="px-4 py-2 bg-red-500 text-white rounded-lg text-sm hover:bg-red-600 transition-colors disabled:cursor-not-allowed disabled:opacity-60"
          >
            {confirmLoading ? "Working…" : isError ? "OK" : "Yes"}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      {/* ── Confirm Dialog ──────────────────────────────────────────────────── */}
      {confirmDialog && (typeof document !== "undefined" ? createPortal(confirmDialog, document.body) : confirmDialog)}

      {/* ── Success Toast ────────────────────────────────────────────────────── */}
      {successOpen && (
        <div className="fixed start-3 end-3 top-3 z-9999 animate-slide-in sm:start-auto sm:end-6 sm:top-6">
          <div className="flex min-w-0 items-center gap-3 rounded-xl bg-green-500 px-5 py-3.5 text-white shadow-xl sm:min-w-[300px]">
            <CheckCircle className="w-5 h-5 shrink-0" />
            <p className="text-sm font-medium flex-1">{successMessage}</p>
            <button
              onClick={onSuccessClose}
              className="text-white/80 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Progress bar */}
          <div className="h-1 bg-green-300 rounded-b-xl overflow-hidden">
            <div
              className="h-full bg-green-600 rounded-b-xl"
              style={{
                animation: `shrink ${successDuration}ms linear forwards`,
              }}
            />
          </div>

          <style>{`
            @keyframes shrink {
              from { width: 100%; }
              to   { width: 0%; }
            }
            @keyframes slide-in {
              from { opacity: 0; transform: translateX(40px); }
              to   { opacity: 1; transform: translateX(0); }
            }
            .animate-slide-in { animation: slide-in 0.25s ease-out; }
          `}</style>
        </div>
      )}
    </>
  );
}
