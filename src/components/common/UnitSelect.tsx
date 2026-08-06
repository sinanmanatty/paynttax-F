import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface UnitOption {
  id: number | string;
  name: string;
  symbol?: string;
  short_name?: string;
}

interface Props {
  value: string;
  units: UnitOption[];
  onChange: (name: string) => void;
  className?: string;
}

const labelFor = (u: UnitOption) => u.symbol || u.short_name || u.name;

export default function UnitSelect({ value, units, onChange, className }: Props) {
  const [open, setOpen] = useState(false);
  const [dropPos, setDropPos] = useState({ top: 0, left: 0, width: 0 });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const options: UnitOption[] = units.length ? units : [{ id: "nos", name: "Nos" }];
  const selected = options.find((u) => u.name === value);

  const updateDropPos = () => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setDropPos({
        top: rect.bottom + window.scrollY + 4,
        left: rect.left + window.scrollX,
        width: Math.max(rect.width, 100),
      });
    }
  };

  const toggleOpen = () => {
    updateDropPos();
    setOpen((prev) => !prev);
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      const portalEl = document.getElementById("unit-select-portal");
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        portalEl &&
        !portalEl.contains(target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    if (!open) return;
    const reposition = () => updateDropPos();
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    return () => {
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
    };
  }, [open]);

  const dropdown = open
    ? createPortal(
        <div
          id="unit-select-portal"
          style={{
            position: "absolute",
            top: dropPos.top,
            left: dropPos.left,
            width: dropPos.width,
            zIndex: 9999,
          }}
          className="max-h-[420px] overflow-y-auto rounded-2xl border border-gray-100 bg-white py-2 shadow-2xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {options.map((u) => (
            <button
              key={u.id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(u.name);
                setOpen(false);
              }}
              className={`block w-full px-2.5 py-1.5 text-left text-xs transition-colors ${
                u.name === value
                  ? "bg-blue-50 font-medium text-[#0146AD]"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              {labelFor(u)}
            </button>
          ))}
        </div>,
        document.body,
      )
    : null;

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        ref={triggerRef}
        type="button"
        onClick={toggleOpen}
        className={
          className ??
          "w-full truncate border-0 bg-transparent px-2 py-1 text-left text-xs focus:outline-none"
        }
      >
        {selected ? labelFor(selected) : value || "Nos"}
      </button>
      {dropdown}
    </div>
  );
}
