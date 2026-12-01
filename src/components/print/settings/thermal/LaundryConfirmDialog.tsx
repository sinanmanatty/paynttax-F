// In-app confirm box for the laundry print pages (replaces the browser's "localhost says" pop-up).
import { X } from "lucide-react";

import { backdropDismiss } from "../../../../utils/backdropDismiss";

export type ConfirmRequest = { title?: string; message: string; confirmLabel?: string; danger?: boolean; onConfirm: () => void };

export default function LaundryConfirmDialog({ request, onClose }: { request: ConfirmRequest | null; onClose: () => void }) {
  if (!request) return null;
  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/35 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="w-[460px] max-w-[calc(100vw-32px)] rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between px-6 pt-5">
          <h2 className="text-[17px] font-bold text-[#102c57]">{request.title || "Please confirm"}</h2>
          <button type="button" onClick={onClose} aria-label="Close"
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>
        <div className="px-6 pb-6 pt-3 text-[15px] leading-6 text-slate-700">{request.message}</div>
        <div className="flex justify-end gap-3 border-t border-gray-200 px-6 py-4">
          <button type="button" onClick={onClose}
            className="h-10 rounded-lg border border-gray-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            Cancel
          </button>
          <button type="button" autoFocus onClick={() => { onClose(); request.onConfirm(); }}
            className={`h-10 rounded-lg px-5 text-sm font-semibold text-white ${request.danger ? "bg-red-600 hover:bg-red-700" : "bg-[#0b74c4] hover:bg-[#075f9f]"}`}>
            {request.confirmLabel || "OK"}
          </button>
        </div>
      </div>
    </div>
  );
}
