import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import CommonModal from "../../components/POS/CommonModal";
import type { OrderDetails } from "./waiterFloor";

type Props = {
  open: boolean;
  takeaway: boolean;
  value: OrderDetails;
  onSave: (details: OrderDetails) => void;
  onClose: () => void;
};

const PRIORITIES = [["", "Normal"], ["priority", "Priority"], ["rush", "Rush"]] as const;
const FIELD = "mt-1 w-full rounded-md border border-slate-300 p-2.5 text-sm outline-none focus:border-[#0D47A1]";

/** Guests, note, allergy and priority of the round about to be sent. */
export default function WaiterOrderDetailsModal({ open, takeaway, value, onSave, onClose }: Props) {
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    if (open) setDraft(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a fresh copy each time it opens
  }, [open]);
  const set = (patch: Partial<OrderDetails>) => setDraft((d) => ({ ...d, ...patch }));
  const step = (by: number) => {
    const next = Math.min(99, (draft.covers ?? 0) + by);
    set({ covers: next > 0 ? next : null });
  };

  return (
    <CommonModal open={open} onClose={onClose} title="Order details" width="max-w-sm">
      <div className="space-y-4 text-sm text-[#081b3f]">
        {takeaway ? (
          <label className="block font-semibold">
            Customer name (optional)
            <input value={draft.customerName} maxLength={80} onChange={(e) => set({ customerName: e.target.value })} className={FIELD} />
          </label>
        ) : (
          <div className="flex items-center justify-between font-semibold">
            Guests
            <span className="flex items-center gap-2">
              <button type="button" aria-label="One guest less" onClick={() => step(-1)} className="flex h-11 w-11 items-center justify-center rounded-md bg-slate-100"><Minus size={16} /></button>
              <span aria-label="Guests" className="w-8 text-center text-lg font-bold">{draft.covers ?? "–"}</span>
              <button type="button" aria-label="One guest more" onClick={() => step(1)} className="flex h-11 w-11 items-center justify-center rounded-md bg-[#1565C0] text-white"><Plus size={16} /></button>
            </span>
          </div>
        )}
        <label className="block font-semibold">
          Note for the whole order
          <textarea value={draft.note} maxLength={300} onChange={(e) => set({ note: e.target.value })} placeholder="e.g. serve everything together" className={`${FIELD} h-20`} />
        </label>
        <label className="block font-semibold text-red-700">
          Allergy
          <input value={draft.allergy} maxLength={200} onChange={(e) => set({ allergy: e.target.value })} placeholder="e.g. nuts, shellfish" className={FIELD} />
        </label>
        <div role="group" aria-label="Priority" className="flex overflow-hidden rounded-md border border-slate-300">
          {PRIORITIES.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={draft.priority === key}
              onClick={() => set({ priority: key })}
              className={`h-11 flex-1 font-semibold ${draft.priority === key ? (key === "rush" ? "bg-red-600 text-white" : "bg-[#0D47A1] text-white") : "bg-white text-slate-600"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => onSave(draft)} className="h-11 w-full rounded-md bg-[#0D47A1] font-bold text-white">Save</button>
      </div>
    </CommonModal>
  );
}
