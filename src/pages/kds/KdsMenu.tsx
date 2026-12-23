import { useEffect, useRef, type ReactNode } from "react";

type Props = {
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
};

/** A header button of the kitchen screen with a list under it. Closes on a tap outside. */
export default function KdsMenu({ label, open, onOpenChange, children }: Props) {
  const box = useRef<HTMLDivElement | null>(null);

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
        <div className="absolute right-0 z-20 mt-2 max-h-[70vh] w-80 overflow-y-auto rounded-lg border border-neutral-700 bg-neutral-800 p-2 shadow-xl">
          {children}
        </div>
      )}
    </div>
  );
}
