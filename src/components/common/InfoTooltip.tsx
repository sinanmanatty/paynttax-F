import { useEffect, useId, useRef, useState } from "react";
import { Info } from "lucide-react";

type InfoTooltipProps = {
  /** Tooltip body. Rendered only while open. */
  text: string;
  /** Accessible name for the icon button, e.g. "About Calculate Tax on Margin". */
  label: string;
  /** Icon size in px. */
  size?: number;
};

/**
 * Small grey info icon with an interactive tooltip.
 *
 * - mouse hover opens, leaving closes (unless pinned by a click)
 * - click / tap / Enter / Space toggles (pins) it
 * - keyboard focus opens; focus leaving closes (even when pinned)
 * - Escape closes; pointer down outside closes
 *
 * No dependency: the project has no shared Tooltip/Popover component.
 */
const InfoTooltip = ({ text, label, size = 14 }: InfoTooltipProps) => {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pinned, setPinned] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const tipId = useId();
  const open = pinned || hovered || focused;

  const closeAll = () => {
    setPinned(false);
    setHovered(false);
    setFocused(false);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) closeAll();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeAll();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <span ref={wrapRef} className="relative inline-flex items-center">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? tipId : undefined}
        className="inline-flex items-center rounded-full text-gray-400 hover:text-gray-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0146AD]/40"
        // Hover is for mouse/pen only; a touch "hover" would fight the tap toggle.
        onPointerEnter={(e) => e.pointerType !== "touch" && setHovered(true)}
        onPointerLeave={(e) => e.pointerType !== "touch" && setHovered(false)}
        onFocus={(e) => {
          // Only keyboard focus opens; a mouse click's focus is handled by onClick.
          if (e.currentTarget.matches(":focus-visible")) setFocused(true);
        }}
        onBlur={(e) => {
          // Focus leaving the icon (e.g. Tab away) closes it, pinned or not.
          if (!wrapRef.current?.contains(e.relatedTarget as Node | null)) closeAll();
        }}
        onClick={() => {
          // Enter/Space on a <button> also fire click.
          // Toggle the pin: a hover/focus-opened tooltip gets pinned open,
          // a pinned one closes.
          const next = !pinned;
          setPinned(next);
          setFocused(false);
          if (!next) setHovered(false);
        }}
      >
        <Info size={size} aria-hidden="true" />
      </button>
      {open && (
        <span
          id={tipId}
          role="tooltip"
          // Keep focus on the icon so pressing on the bubble doesn't blur-close it.
          onMouseDown={(e) => e.preventDefault()}
          className="absolute left-1/2 top-full z-50 mt-1.5 w-64 -translate-x-1/2 rounded-md bg-gray-800 px-2.5 py-1.5 text-xs font-normal leading-snug text-white shadow-lg"
        >
          {text}
        </span>
      )}
    </span>
  );
};

export default InfoTooltip;
