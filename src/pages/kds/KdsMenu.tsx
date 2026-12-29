import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

type Props = {
  label: string;
  /** Shown in place of the label, which then only names the button. */
  icon?: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
};

const PANEL_WIDTH = 320;
const EDGE = 8;

/** A header button of the kitchen screen with a list under it. Closes on a tap outside. */
export default function KdsMenu({ label, icon, open, onOpenChange, children }: Props) {
  const box = useRef<HTMLDivElement | null>(null);
  // The list hangs from the right edge of its button. On a screen where the bar wraps, the button is at the left edge and
  // the dish names would be off the screen: the list then moves right by what is missing.
  const [shift, setShift] = useState(0);

  useLayoutEffect(() => {
    if (open && box.current) setShift(Math.max(0, PANEL_WIDTH + EDGE - box.current.getBoundingClientRect().right));
  }, [open, label]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      const target = e.target as Element;
      // A question asked from the list ("Log out of this device?") opens outside of it, and its answer still counts.
      if (box.current && !box.current.contains(target) && !target.closest?.("[role=dialog]")) onOpenChange(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open, onOpenChange]);

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        aria-expanded={open}
        aria-label={icon ? label : undefined}
        title={icon ? label : undefined}
        onClick={() => onOpenChange(!open)}
        className={`flex h-10 items-center rounded-md px-3 text-sm font-semibold ${open ? "bg-neutral-600" : "bg-neutral-800 hover:bg-neutral-700"}`}
      >
        {icon ?? label}
      </button>
      {open && (
        <div style={{ right: -shift, width: PANEL_WIDTH }} className="absolute z-20 mt-2 max-h-[70vh] max-w-[calc(100vw-16px)] overflow-y-auto rounded-lg border border-neutral-700 bg-neutral-800 p-2 shadow-xl">
          {children}
        </div>
      )}
    </div>
  );
}
