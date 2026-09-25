import { useState } from "react";
import { Plus, List, X, ScanLine } from "lucide-react";
import { backdropDismiss } from "../../utils/backdropDismiss";

interface BatchSelectionModalProps {
  open: boolean;
  onClose: () => void;
  onCreateNew: () => void;
  onSelectExisting: () => void;
  /** Optional — when provided, shows an inline "scan/type a batch barcode"
   * row beneath the two main choices. Backward compatible: callers that
   * don't pass this (e.g. ProductTable's Purchase/Sales flow) render
   * exactly as before. Caller is responsible for the actual barcode
   * lookup + error handling; this component just collects the value. */
  onScanBarcode?: (barcode: string) => void;
  hideCreateNew?: boolean;
}

export default function BatchSelectionModal({
  open,
  onClose,
  onCreateNew,
  onSelectExisting,
  onScanBarcode,
  hideCreateNew,
}: BatchSelectionModalProps) {
  const [scanValue, setScanValue] = useState("");

  if (!open) return null;

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-lg mx-4 rounded-lg bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between bg-gradient-to-r from-[#1e6fd9] to-[#0146AD] px-5 py-3">
          <h2 className="text-sm font-semibold text-white">Batch Selection</h2>
          <button
            onClick={onClose}
            className="flex h-6 w-6 items-center justify-center rounded bg-white/20 text-white hover:bg-white/30 transition"
          >
            <X size={14} />
          </button>
        </div>

        <div className={`grid gap-4 p-6 ${hideCreateNew ? "grid-cols-1" : "grid-cols-2"}`}>
          {!hideCreateNew && (
            <button
              type="button"
              onClick={onCreateNew}
              className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-[#0146AD] py-8 text-[#0146AD] hover:bg-blue-50 transition-colors"
            >
              <Plus size={22} />
              <span className="text-sm font-semibold">Create New Batch</span>
            </button>
          )}
          <button
            type="button"
            onClick={onSelectExisting}
            className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-[#0146AD] py-8 text-[#0146AD] hover:bg-blue-50 transition-colors"
          >
            <List size={22} />
            <span className="text-sm font-semibold">Select Existing Batch</span>
          </button>
        </div>

        {onScanBarcode && (
          <div className="border-t border-gray-100 px-6 pb-5 pt-4">
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-gray-600">
              <ScanLine size={14} /> Or scan / enter a batch barcode
            </label>
            <div className="flex gap-2">
              <input
                autoFocus
                value={scanValue}
                onChange={(e) => setScanValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && scanValue.trim()) {
                    onScanBarcode(scanValue.trim());
                    setScanValue("");
                  }
                }}
                placeholder="Scan batch barcode..."
                className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#0146AD]"
              />
              <button
                type="button"
                disabled={!scanValue.trim()}
                onClick={() => {
                  onScanBarcode(scanValue.trim());
                  setScanValue("");
                }}
                className="rounded-md bg-[#0146AD] px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
              >
                Go
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
