import { ReceiptText, X } from "lucide-react";
import { nestKotItems } from "../../utils/cartAddons";
import { refireBadge } from "../../utils/kotRefire";
import { ticketFlags } from "../../utils/kdsTickets";
import { isVoidable, type FloorItem, type FloorKot } from "./waiterFloor";

const STATUS: Record<string, { label: string; className: string }> = {
  pending: { label: "PENDING", className: "bg-slate-200 text-slate-600" },
  in_progress: { label: "COOKING", className: "bg-amber-200 text-amber-800" },
  completed: { label: "READY", className: "bg-emerald-200 text-emerald-800" },
  cancelled: { label: "VOID", className: "bg-red-200 text-red-800" },
};

type Props = {
  kots: FloorKot[];
  /** Managers only, as the server checks; undefined hides the buttons. */
  onVoid?: (kot: FloorKot, item: FloorItem) => void;
  /** Dine-in only. */
  bill?: { requested: boolean; busy: boolean; onToggle: () => void };
};

/** What the kitchen already has for this order, with its live state. */
export default function WaiterSentKots({ kots, onVoid, bill }: Props) {
  if (kots.length === 0) return null;
  return (
    <div className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase text-amber-700">Already Sent</p>
        {bill && (
          <button
            type="button"
            aria-pressed={bill.requested}
            disabled={bill.busy}
            onClick={bill.onToggle}
            className={`flex h-9 items-center gap-1.5 rounded-md px-3 text-xs font-bold disabled:opacity-50 ${
              bill.requested ? "bg-amber-400 text-amber-950" : "border border-[#0D47A1] bg-white text-[#0D47A1]"
            }`}
          >
            <ReceiptText size={14} /> {bill.requested ? "Bill requested · undo" : "Request bill"}
          </button>
        )}
      </div>
      {kots.map((k) => {
        const { allergy } = ticketFlags(k);
        return (
          <div key={k.id} className="mb-1.5 last:mb-0">
            <span className="text-xs font-semibold text-amber-900">{k.kot_no}:</span>
            {k.narration && <span className="ml-1 text-xs italic text-amber-800">{k.narration}</span>}
            {allergy && <span className="ml-1 rounded bg-yellow-300 px-1.5 text-[10px] font-black uppercase text-black">Allergy</span>}
            <div className="mt-1 flex flex-wrap gap-1.5">
              {nestKotItems(k.items).map(({ line: i, isAddon }) => {
                const status = STATUS[i.line_status] ?? { label: i.line_status.toUpperCase(), className: "bg-slate-200 text-slate-600" };
                const badge = refireBadge(k.refires, i.id);
                return (
                  <span key={i.id} className={`inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs text-amber-900 shadow-sm ${isAddon ? "border border-blue-200" : ""}`}>
                    <span className={i.line_status === "cancelled" ? "line-through" : undefined}>{isAddon && "+ "}{i.qty}× {i.product_name}</span>
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${status.className}`}>{status.label}</span>
                    {badge && (
                      <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${badge.ready ? "bg-emerald-200 text-emerald-800" : "bg-orange-200 text-orange-900"}`}>
                        {badge.label}
                      </span>
                    )}
                    {onVoid && isVoidable(i) && (
                      <button
                        type="button"
                        aria-label={`Void ${i.product_name}`}
                        onClick={() => onVoid(k, i)}
                        className="-mr-1 flex h-7 w-7 items-center justify-center rounded-full text-red-600 hover:bg-red-50"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </span>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
