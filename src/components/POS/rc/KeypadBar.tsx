import { Plus, ArrowLeft, Minus } from "lucide-react";

// Bottom keypad bar for the Restaurant/Cafe POS product-grid column.
// Digits build a scratch qty (`value`) the cashier is about to apply to
// the most-recently-added cart line: ADD increases that line's qty by
// the typed amount (defaults to 1 if nothing typed), LESS decreases it
// (updateQty in posOrderStore already drops the line if qty hits 0).
// BACK/CLEAR only ever touch the typed scratch value, never the cart
// directly -- CartPanel's own +/- buttons remain the way to nudge an
// arbitrary (non-last) line.
type Props = {
  pendingCount: number;
  value: string;
  onDigit: (digit: string) => void;
  onAdd: () => void;
  onLess: () => void;
  onBack: () => void;
  onClearDraft: () => void;
  disabled: boolean;
};

const ROW1 = ["1", "2", "3", "4", "5"];
const ROW2 = ["6", "7", "8", "9", "0"];

const digitClass =
  "h-12 rounded-md border border-[#E0E0E0] bg-white text-base font-semibold text-[#081b3f] transition hover:bg-slate-50";

const actionClass =
  "flex h-12 flex-col items-center justify-center gap-0.5 rounded-md text-[11px] font-bold uppercase tracking-wide text-white transition disabled:cursor-not-allowed disabled:opacity-50";

export default function KeypadBar({
  pendingCount,
  value,
  onDigit,
  onAdd,
  onLess,
  onBack,
  onClearDraft,
  disabled,
}: Props) {
  return (
    <div className="hidden min-h-[144px] shrink-0 items-stretch gap-3 border-t border-[#E0E0E0] bg-white p-3 lg:flex">
      <div className="flex w-28 shrink-0 flex-col items-center justify-center gap-1 rounded-md border border-[#E0E0E0] bg-slate-50 px-2 py-1 text-center">
        <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#0D47A1]">
          Pending
        </span>
        <span className="h-px w-8 bg-slate-300" />
        <span className="text-sm font-extrabold text-[#081b3f]">{pendingCount} Items</span>
      </div>

      <div className="flex flex-1 flex-col gap-2">
        {value && (
          <span className="text-[11px] font-semibold text-slate-500">
            Qty to apply: <span className="text-[#081b3f]">{value}</span>
          </span>
        )}

        <div className="grid flex-1 grid-cols-7 gap-2">
          {ROW1.map((d) => (
            <button key={d} type="button" onClick={() => onDigit(d)} className={digitClass}>
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={onAdd}
            disabled={disabled}
            className={`${actionClass} bg-[#2E7D32] hover:bg-[#276b2a]`}
          >
            <Plus size={14} />
            Add
          </button>
          <button
            type="button"
            onClick={onBack}
            className={`${actionClass} bg-[#1565C0] hover:bg-[#0d4e9e]`}
          >
            <ArrowLeft size={14} />
            Back
          </button>

          {ROW2.map((d) => (
            <button key={d} type="button" onClick={() => onDigit(d)} className={digitClass}>
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={onLess}
            disabled={disabled}
            className={`${actionClass} bg-[#DC2626] hover:bg-[#c11f1f]`}
          >
            <Minus size={14} />
            Less
          </button>
          <button
            type="button"
            onClick={onClearDraft}
            className={`${actionClass} bg-[#1565C0] hover:bg-[#0d4e9e]`}
          >
            C
            Clear
          </button>
        </div>
      </div>
    </div>
  );
}
