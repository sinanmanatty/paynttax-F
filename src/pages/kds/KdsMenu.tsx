import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

type Props = {
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
};

const PANEL_WIDTH = 320;
const EDGE = 8;

/** A header button of the kitchen screen with a list under it. Closes on a tap outside. */
export default function KdsMenu({ label, open, onOpenChange, children }: Props) {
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
      if (box.current && !box.current.contains(e.target as Node)) onOpenChange(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open, onOpenChange]);

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        className="rounded bg-neutral-700 px-3 py-1.5 text-sm hover:bg-neutral-600"
      >
        {label}
      </button>
      {open && (
        <div style={{ right: -shift, width: PANEL_WIDTH }} className="absolute z-20 mt-2 max-h-[70vh] max-w-[calc(100vw-16px)] overflow-y-auto rounded-lg border border-neutral-700 bg-neutral-800 p-2 shadow-xl">
          {children}
        </div>
      )}
    </div>
  );
}
