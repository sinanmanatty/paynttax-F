import { useEffect } from "react";
import { backdropDismiss } from "../../utils/backdropDismiss";

interface CommonModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  width?: string;
  scale?: number;
}

export default function CommonModal({
  open,
  onClose,
  title,
  children,
  width = "max-w-lg",
  scale = 1,
}: CommonModalProps) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.body.style.overflow = open ? "hidden" : "";
    if (open) document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div
        className={`origin-center bg-white rounded-lg shadow-xl w-full ${width} mx-4`}
        style={{ transform: `scale(${scale})` }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200">
          <h2 className="text-sm font-semibold text-gray-800">{title}</h2>
          <button
            onClick={onClose}
            className="flex h-6 w-6 items-center justify-center rounded-full bg-transparent text-gray-400 transition hover:text-gray-600"
          >
            ✕
          </button>
        </div>
        {/* Body */}
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
