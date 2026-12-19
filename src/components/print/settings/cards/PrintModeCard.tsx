import type { KeyboardEvent, MouseEvent } from "react";
import type { LucideIcon } from "lucide-react";

type Props = {
  icon: LucideIcon;
  title: string;
  description: string;
  selected: boolean;
  isDefault: boolean;
  onSelect: () => void;
  onSetDefault?: () => void;
  /** A view-only card (no printer type of its own to make the default), e.g. the kitchen ticket. */
  hideDefault?: boolean;
};

// Selector card replacing the old centered REGULAR/THERMAL/DOT MATRIX tab
// buttons. The card body (icon/title/description) is VIEW-ONLY — clicking
// it only switches which settings section is shown (onSelect) and never
// touches the persisted default print mode. Only the separate
// "Set as default" control (onSetDefault) changes the saved default, so
// browsing a mode's settings can never silently overwrite what the app
// actually prints with.
export default function PrintModeCard({
  icon: Icon,
  title,
  description,
  selected,
  isDefault,
  onSelect,
  onSetDefault,
  hideDefault = false,
}: Props) {
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect();
    }
  };

  const handleSetDefaultClick = (event: MouseEvent<HTMLButtonElement>) => {
    // Stop the click from bubbling to the card's own onSelect — this is a
    // separate click target with a separate effect (persisting the
    // default), not just a bigger hitbox for onSelect.
    event.stopPropagation();
    onSetDefault?.();
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={handleKeyDown}
      className={`flex flex-1 cursor-pointer flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition ${
        selected
          ? "border-[#0073c8] bg-[#eaf4fd]"
          : "border-gray-200 bg-white hover:border-gray-300"
      }`}
    >
      <Icon
        size={20}
        strokeWidth={2}
        className={selected ? "text-[#0073c8]" : "text-slate-400"}
      />
      <div className="text-[14px] font-semibold text-slate-700">{title}</div>
      <div className="text-[12px] text-slate-400">{description}</div>

      {hideDefault ? null : isDefault ? (
        <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Default
        </span>
      ) : (
        <button
          type="button"
          onClick={handleSetDefaultClick}
          className="mt-1 text-[11px] font-medium text-[#0073c8] hover:underline"
        >
          Set as default
        </button>
      )}
    </div>
  );
}
