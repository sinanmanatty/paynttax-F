import { useEffect } from "react";

export default function RightDrawer({ open, onClose, children }: any) {
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  return (
    <>
      {open && (
        <div onClick={onClose} className="fixed inset-0 bg-black/30 backdrop-blur-sm z-40" />
      )}
      <div
        className={`fixed top-0 right-0 h-full w-96 bg-white shadow-lg transition-transform z-50 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="p-4 flex justify-between">
          <button onClick={onClose}>Close</button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </>
  );
}
