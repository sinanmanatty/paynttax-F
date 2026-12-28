import { useEffect } from "react";
import { History as HistoryIcon } from "lucide-react";

import DocumentHistory from "./DocumentHistory";
import { backdropDismiss } from "../../utils/backdropDismiss";
import type { DocumentKind } from "../../utils/savedDocumentPrint";

/**
 * Saved Quotations / Sales Orders / Delivery Notes in a pop-up, opened from the
 * page header's History button (the same pattern as the Proforma page). The
 * creation pages stay free of an embedded history table; the list is read-only
 * apart from reprinting.
 */
export default function DocumentHistoryModal({
  kind,
  open,
  onClose,
}: {
  kind: DocumentKind;
  open: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!open) return null;

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4">
      <div className="flex max-h-[80vh] w-full max-w-[960px] flex-col overflow-hidden rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
          <h3 className="flex items-center gap-2 text-base font-semibold text-gray-800">
            <HistoryIcon size={16} />
            History
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-red-500 text-white transition-colors hover:bg-red-600"
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        <div className="flex-1 overflow-auto px-3 pb-3">
          <DocumentHistory kind={kind} />
        </div>
      </div>
    </div>
  );
}
