import { X } from "lucide-react";
import { backdropDismiss } from "../../utils/backdropDismiss";

type Props = {
  open: boolean;
  pageName?: string;
  onCancel: () => void;
  onConfirm: () => void;
};

export default function LeavePageConfirmDialog({
  open,
  pageName = "this page",
  onCancel,
  onConfirm,
}: Props) {
  if (!open) return null;

  return (
    <div {...backdropDismiss(onCancel)} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/35 backdrop-blur-sm">
      <div className="w-[550px] max-w-[calc(100vw-32px)] rounded-md bg-white shadow-xl">
        <div className="flex items-center justify-between px-7 py-5">
          <h2 className="text-lg font-bold text-[#102c57]">Please Confirm !</h2>
          <button
            type="button"
            onClick={onCancel}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-red-200 text-red-600 transition hover:bg-red-50"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-7 pb-9 text-[17px] font-semibold leading-8 text-[#102c57]">
          You have unsaved changes in {pageName}. Do you really want to leave this page?
        </div>

        <div className="flex justify-end gap-3 border-t border-gray-200 px-7 py-4">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 w-20 rounded-lg bg-red-600 text-sm font-bold text-white transition hover:bg-red-700"
          >
            No
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-10 w-20 rounded-lg bg-[#0b74c4] text-sm font-bold text-white transition hover:bg-[#075f9f]"
          >
            Yes
          </button>
        </div>
      </div>
    </div>
  );
}
