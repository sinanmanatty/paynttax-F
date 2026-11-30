import { useEffect } from "react";
import { createPortal } from "react-dom";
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
  widthClassName = "w-full sm:w-[470px]",
  headerClassName = "bg-[#0146AD]",
  bodyClassName = "p-5",
  footerClassName = "border-t border-gray-300 bg-white",
  submitClassName = "bg-[#0146AD] text-white",
  cancelClassName = "bg-gray-300 text-gray-700",
}: Props) {
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!open) return null;

  const content = (
    <>
      {/* OVERLAY */}
      {open && (
        <div onClick={onClose} className="fixed inset-0 bg-black/30 backdrop-blur-sm z-40" />
      )}

      {/* DRAWER */}
      <div
        role="dialog"
        aria-modal="true"
        aria-hidden={!open}
        className={`fixed top-0 right-0 z-50 flex h-[100dvh] max-w-full flex-col bg-white shadow-xl ${widthClassName} transform transition-transform duration-300 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* HEADER */}
        <div
          className={`flex shrink-0 justify-between items-center text-white px-4 py-3 ${headerClassName}`}
        >
          <h2 className="text-sm font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded p-1 hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* BODY */}
        <div
          className={`min-h-0 flex-1 overflow-y-auto ${bodyClassName}`}
        >
          {children}
        </div>

        {/* ✅ FOOTER (REUSABLE BUTTONS) */}
        {showFooter && (
          <div className={`flex shrink-0 gap-3 p-3 sm:p-4 ${footerClassName}`}>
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

  return typeof document !== "undefined" ? createPortal(content, document.body) : content;
}
