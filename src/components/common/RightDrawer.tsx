import { X } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
};

export default function RightDrawer({
  open,
  onClose,
  title,
  children,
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
        <div className="px-7 py-4 overflow-y-auto h-[calc(100%-60px)]">
          {children}
        </div>
      </div>
    </>
  );
}