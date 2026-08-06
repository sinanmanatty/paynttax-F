import { Plus, List, X } from "lucide-react";

interface BatchSelectionModalProps {
  open: boolean;
  onClose: () => void;
  onCreateNew: () => void;
  onSelectExisting: () => void;
}

export default function BatchSelectionModal({
  open,
  onClose,
  onCreateNew,
  onSelectExisting,
}: BatchSelectionModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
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

        <div className="grid grid-cols-2 gap-4 p-6">
          <button
            type="button"
            onClick={onCreateNew}
            className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-[#0146AD] py-8 text-[#0146AD] hover:bg-blue-50 transition-colors"
          >
            <Plus size={22} />
            <span className="text-sm font-semibold">Create New Batch</span>
          </button>
          <button
            type="button"
            onClick={onSelectExisting}
            className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-[#0146AD] py-8 text-[#0146AD] hover:bg-blue-50 transition-colors"
          >
            <List size={22} />
            <span className="text-sm font-semibold">Select Existing Batch</span>
          </button>
        </div>
      </div>
    </div>
  );
}
