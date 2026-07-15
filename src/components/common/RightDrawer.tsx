import { useEffect } from "react";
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
  widthClassName?: string;
  headerClassName?: string;
  bodyClassName?: string;
  footerClassName?: string;
  submitClassName?: string;
  cancelClassName?: string;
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
  widthClassName = "w-[470px]",
  headerClassName = "bg-[#0146AD]",
  bodyClassName = "p-4",
  footerClassName = "border-t border-gray-300 bg-white",
  submitClassName = "bg-[#0146AD] text-white",
  cancelClassName = "bg-gray-300 text-gray-700",
}: Props) {
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  return (
    <>
      {/* OVERLAY */}
      {open && (
        <div onClick={onClose} className="fixed inset-0 bg-black/30 backdrop-blur-sm z-40" />
      )}

      {/* DRAWER */}
      <div
        className={`fixed top-0 right-0 h-full ${widthClassName} bg-white shadow-xl z-50 transform transition-transform duration-300 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* HEADER */}
        <div
          className={`flex justify-between items-center text-white px-4 py-3 ${headerClassName}`}
        >
          <h2 className="text-sm font-semibold">{title}</h2>
          <X className="cursor-pointer" onClick={onClose} />
        </div>

        {/* BODY */}
        <div
          className={`overflow-y-auto h-[calc(100%-120px)] ${bodyClassName}`}
        >
          {children}
        </div>

        {/* ✅ FOOTER (REUSABLE BUTTONS) */}
        {showFooter && (
          <div className={`p-4 flex gap-3 ${footerClassName}`}>
            <button
              onClick={onSubmit}
              disabled={submitDisabled}
              className={`flex-1 py-2 rounded-md disabled:cursor-not-allowed disabled:opacity-60 ${submitClassName}`}
            >
              {submitLabel}
            </button>

            <button
              onClick={onClose}
              className={`flex-1 py-2 rounded-md ${cancelClassName}`}
            >
              {cancelLabel}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
