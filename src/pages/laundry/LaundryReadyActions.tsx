// Ready pieces: tell the customer (WhatsApp), or move pieces marked ready by mistake back to In process.
import { useState } from "react";
import toast from "react-hot-toast";
import { inputCls } from "../../components/Billing/billingStyles";
import { apiErrorMessage } from "../../utils/apiError";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import { btnSecondary } from "./LaundryCommon";

export default function LaundryReadyActions({ order, canUndo, busy, onUndo }: {
  order: LaundryAny; canUndo: boolean; busy: boolean; onUndo: (ids: number[], reason: string) => Promise<boolean>;
}) {
  const ready: LaundryAny[] = (order.pieces || []).filter((p: LaundryAny) => p.status === "READY");
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [reason, setReason] = useState("");
  if (!ready.length) return null;
  const ids = picked.filter((id) => ready.some((p) => p.id === id));

  const send = async () => {
    // Opened before the request: a window opened after waiting is blocked as a popup.
    const tab = window.open("", "_blank");
    try {
      const message = await laundryApi.readyMessage(order.id);
      if (message.whatsapp_url) {
        if (tab) {
          tab.opener = null;
          tab.location.href = message.whatsapp_url;
        } else toast.error("The browser blocked the WhatsApp window. Allow popups and try again.");
        return;
      }
      tab?.close();
      await navigator.clipboard.writeText(message.text);
      toast.success("No mobile number. Message copied.");
    } catch (error) {
      tab?.close();
      toast.error(apiErrorMessage(error, "Could not prepare the message."));
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btnSecondary} onClick={() => void send()}>
          {order.customer_mobile ? "Send ready message (WhatsApp)" : "Copy ready message"}
        </button>
        {canUndo && !open ? (
          <button type="button" className={btnSecondary} onClick={() => { setPicked(ready.map((p) => p.id)); setReason(""); setOpen(true); }}>Undo ready</button>
        ) : null}
      </div>
      {canUndo && open ? (
        <div className="space-y-2 rounded border border-slate-200 p-2">
          <div className="text-xs font-medium text-slate-600">Pieces to move back to In process</div>
          <div className="max-h-32 space-y-1 overflow-y-auto">
            {ready.map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={ids.includes(p.id)}
                  onChange={(e) => setPicked((cur) => (e.target.checked ? [...cur, p.id] : cur.filter((i) => i !== p.id)))} />
                {p.garment_label || `Piece ${p.piece_seq}`}
              </label>
            ))}
          </div>
          <input className={inputCls} aria-label="Why move back" placeholder="Reason (required)" value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="flex gap-2">
            <button type="button" className={btnSecondary} onClick={() => setOpen(false)}>Close</button>
            <button type="button" className={btnSecondary} disabled={busy || !ids.length || reason.trim().length < 3}
              onClick={async () => { if (await onUndo(ids, reason.trim())) setOpen(false); }}>Move back</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
