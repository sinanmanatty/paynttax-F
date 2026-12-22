import { useState } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "../../i18n";

type Props = {
  voucherNo: string;
  busy: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  /** Wording for documents other than a voucher. */
  message?: string;
  keepLabel?: string;
  confirmLabel?: string;
};

// Confirmation for reversing a saved voucher. A reason is mandatory and is kept
// with the reversal for audit. Mount it only while a voucher is being cancelled.
export default function CancelVoucherDialog({
  voucherNo,
  busy,
  onClose,
  onConfirm,
  message = "This reverses the ledger entries for this voucher and cannot be undone.",
  keepLabel = "Keep voucher",
  confirmLabel = "Cancel voucher",
}: Props) {
  const { t } = useLanguage();
  const [reason, setReason] = useState("");
  const trimmed = reason.trim();

  return createPortal(
    <div className="fixed inset-0 z-9999 flex items-center justify-center bg-black/40 p-3">
      <div role="dialog" aria-modal="true" aria-label={`${t("Cancel")} ${voucherNo}`} className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl">
        <h2 className="text-base font-semibold text-[#102c57]">{t("Cancel")} {voucherNo}?</h2>
        <p className="mt-1 text-sm text-gray-600">
          {t(message)}
        </p>
        <label className="mt-3 block text-sm font-medium text-gray-700">
          {t("Reason")}
          <textarea
            autoFocus
            rows={2}
            maxLength={200}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-[#0146AD] focus:outline-none"
          />
        </label>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" disabled={busy} onClick={onClose} className="min-h-10 rounded-md border border-gray-300 px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50">
            {t(keepLabel)}
          </button>
          <button type="button" disabled={busy || !trimmed} onClick={() => onConfirm(trimmed)} className="min-h-10 rounded-md bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">
            {busy ? t("Cancelling...") : t(confirmLabel)}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
