import { useEffect, useState } from "react";
import CommonModal from "../CommonModal";
import type { KotRefire } from "../../../utils/kotRefire";

const QUICK_REASONS = ["Pressed by mistake", "Guest does not want it any more", "Dish was fine"];

type Props = { refire: KotRefire | null; busy: boolean; onConfirm: (reason: string) => void; onClose: () => void };

/** Takes back a refire the kitchen has not finished: its stock and its wastage cost return. */
export default function UndoRefireModal({ refire, busy, onConfirm, onClose }: Props) {
  const [reason, setReason] = useState("");
  useEffect(() => setReason(""), [refire?.id]);
  const close = () => {
    if (!busy) onClose();
  };

  return (
    <CommonModal open={refire !== null} onClose={close} title={`Undo refire ${refire?.refire_no ?? ""}`} width="max-w-md">
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          {refire?.qty}× {refire?.product_name}. The kitchen is told to stop. Stock and cost go back.
        </p>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_REASONS.map((text) => (
            <button key={text} type="button" onClick={() => setReason(text)}
              className={`rounded border px-2 py-1 text-xs ${reason === text ? "border-orange-500 bg-orange-50 font-medium text-orange-700" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>
              {text}
            </button>
          ))}
        </div>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold uppercase text-slate-500">
            Reason <span className="text-red-500">*</span>
          </span>
          <input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)}
            className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-orange-500" />
        </label>
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button type="button" onClick={close} disabled={busy}
            className="h-10 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50">
            Close
          </button>
          <button type="button" disabled={busy || !reason.trim()} onClick={() => onConfirm(reason.trim())}
            className="h-10 rounded-md bg-orange-600 px-5 text-sm font-bold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50">
            {busy ? "Undoing…" : "Undo refire"}
          </button>
        </div>
      </div>
    </CommonModal>
  );
}
