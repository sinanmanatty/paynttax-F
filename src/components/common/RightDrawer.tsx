import { X } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  onSubmit?: () => void;
  submitLabel?: string;
  cancelLabel?: string;
  showFooter?: boolean;
  submitDisabled?: boolean;
};

export default function RightDrawer({
  open,
  onClose,
  title,
  children,
  onSubmit,
  submitLabel = "CREATE",
  cancelLabel = "CANCEL",
  showFooter = true,
  submitDisabled = false,
}: Props) {
  return (
    <>
      {/* OVERLAY */}
      {open && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-black/30 z-40"
        />
      )}

      {/* DRAWER */}
      <div
        className={`fixed top-0 right-0 h-full w-[470px] bg-white shadow-xl z-50 transform transition-transform duration-300 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* HEADER */}
        <div className="flex justify-between items-center bg-[#0146AD] text-white px-4 py-3">
          <h2 className="text-sm font-semibold">{title}</h2>
          <X className="cursor-pointer" onClick={onClose} />
        </div>

        {/* BODY */}
        <div className="overflow-y-auto h-[calc(100%-120px)] p-4">
          {children}
        </div>

        {/* ✅ FOOTER (REUSABLE BUTTONS) */}
        {showFooter && (
          <div className="p-4 border-t border-gray-300 bg-white flex gap-3">
            <button
              onClick={onSubmit}
              className="flex-1 bg-[#0146AD] text-white py-2 rounded-md"
            >
              {submitLabel}
            </button>

            <button
              onClick={onClose}
              className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-md"
            >
              {cancelLabel}
            </button>
          </div>
        )}
      </div>
    </>
  );
}