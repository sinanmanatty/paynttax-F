import { useEffect, useState } from "react";
import { Flame, Minus, Plus } from "lucide-react";
import CommonModal from "../CommonModal";
import { REFIRE_REASONS, type RefireReason, type RefireRequest } from "../../../utils/kotRefire";

type Props = {
  open: boolean;
  kotNo: string;
  dishName: string;
  /** Quantity on the KOT line: no more than that can be cooked again at once. */
  maxQty: number;
  /** False when nothing tells the kitchen (counter only, or an item without a kitchen). */
  toKitchen: boolean;
  busy: boolean;
  error: string | null;
  onConfirm: (request: RefireRequest) => void;
  onClose: () => void;
};

export default function RefireModal({ open, kotNo, dishName, maxQty, toKitchen, busy, error, onConfirm, onClose }: Props) {
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState<RefireReason | null>(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) return;
    setQty(Math.min(1, maxQty));
    setReason(null);
    setNote("");
  }, [open, maxQty]);

  const close = () => {
    if (!busy) onClose();
  };

  return (
    <CommonModal open={open} onClose={close} title="Refire dish" width="max-w-md">
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg border border-orange-200 bg-orange-50 p-3 text-sm text-orange-900">
          <Flame className="mt-0.5 shrink-0 text-orange-600" size={18} />
          <div>
            <p className="font-semibold">{dishName} on {kotNo}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-orange-800">
              {toKitchen ? "The kitchen cooks it again. " : ""}The guest pays nothing extra and the bill does not change. The food
              used is booked as wastage.
            </p>
          </div>
        </div>

        <div role="radiogroup" aria-label="Reason">
          <span className="mb-1.5 block text-xs font-semibold uppercase text-slate-500">
            Reason <span className="text-red-500">*</span>
          </span>
          <div className="grid grid-cols-2 gap-2">
            {REFIRE_REASONS.map((r) => (
              <button
                key={r.code}
                type="button"
                role="radio"
                aria-checked={reason === r.code}
                onClick={() => setReason(r.code)}
                className={`h-11 rounded-md border text-sm font-semibold transition ${
                  reason === r.code
                    ? "border-orange-500 bg-orange-500 text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {maxQty > 1 && (
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">Quantity (of {maxQty})</span>
            <div className="flex items-center gap-2">
              <button type="button" aria-label="Less" onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="flex h-10 w-10 items-center justify-center rounded-md border border-slate-300 hover:bg-slate-50">
                <Minus size={16} />
              </button>
              <span className="w-8 text-center text-base font-bold" data-testid="refire-qty">{qty}</span>
              <button type="button" aria-label="More" onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                className="flex h-10 w-10 items-center justify-center rounded-md border border-slate-300 hover:bg-slate-50">
                <Plus size={16} />
              </button>
            </div>
          </div>
        )}

        <label className="block">
          <span className="mb-1 block text-xs font-semibold uppercase text-slate-500">Note for the kitchen (optional)</span>
          <input
            value={note}
            maxLength={200}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Less spicy this time"
            className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-orange-500"
          />
        </label>

        {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</p>}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button type="button" onClick={close} disabled={busy}
            className="h-10 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50">
            Close
          </button>
          <button
            type="button"
            disabled={busy || reason === null}
            onClick={() => reason && onConfirm({ qty, reason_code: reason, note: note.trim() || null })}
            className="h-10 rounded-md bg-orange-600 px-5 text-sm font-bold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Sending…" : "Refire"}
          </button>
        </div>
      </div>
    </CommonModal>
  );
}
