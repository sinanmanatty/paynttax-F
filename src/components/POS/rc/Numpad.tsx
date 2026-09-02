// Reusable touch-friendly numeric keypad for the Restaurant/Cafe POS.
// Plain mode (no onClear/onBackspace passed): 3x3 grid, digits 1-9 only --
// used under the category sidebar, matches the reference exactly.
// Cash-entry mode (onClear/onBackspace passed): adds a 4th row (C / 0 /
// backspace), used in ActionControls' payment scratch pad -- 3x4 grid.
type Props = {
  onDigit: (digit: string) => void;
  onClear?: () => void;
  onBackspace?: () => void;
  size?: "normal" | "compact";
};

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

export default function Numpad({ onDigit, onClear, onBackspace, size = "normal" }: Props) {
  const cellClass =
    size === "compact"
      ? "h-10 rounded-md border border-[#E0E0E0] bg-white text-base font-semibold text-[#081b3f] transition hover:bg-slate-50"
      : "h-14 rounded-md border border-[#E0E0E0] bg-white text-xl font-semibold text-[#081b3f] transition hover:bg-slate-50";

  const showExtraRow = Boolean(onClear || onBackspace);

  return (
    <div className="grid grid-cols-3 gap-2">
      {DIGITS.map((d) => (
        <button key={d} type="button" onClick={() => onDigit(d)} className={cellClass}>
          {d}
        </button>
      ))}
      {showExtraRow && (
        <>
          <button type="button" onClick={onClear} className={`${cellClass} text-red-600`}>
            C
          </button>
          <button type="button" onClick={() => onDigit("0")} className={cellClass}>
            0
          </button>
          <button type="button" onClick={onBackspace} className={cellClass}>
            ⌫
          </button>
        </>
      )}
    </div>
  );
}
