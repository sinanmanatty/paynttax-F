// components/common/SearchableSelect.tsx

import { useState, useRef, useEffect } from "react";
import { ChevronDown, Search } from "lucide-react";

interface Option {
  value: number | string;
  label: string;
}

interface Props {
  id?: string;
  options: Option[];
  placeholder?: string;
  value?: number | string | null;
  onChange?: (value: number | string, option: Option) => void;
  searchable?: boolean;
  className?: string;
  triggerClassName?: string;
  menuClassName?: string;
  showScrollbar?: boolean;
  ariaLabel?: string;
}

export default function SearchableSelect({
  id,
  options,
  placeholder = "Select...",
  value,
  onChange,
  searchable = true,
  className = "",
  triggerClassName = "",
  menuClassName = "",
  showScrollbar = false,
  ariaLabel,
}: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value);

  const filtered = options.filter((o) =>
    o.label.toLowerCase().includes(search.toLowerCase()),
  );

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setSearch("");
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={ref} className={`relative w-full min-w-0 ${className}`}>
      {/* TRIGGER */}
      <button
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`flex h-9 w-full min-w-0 items-center justify-between rounded-lg border border-gray-300 bg-white px-3 text-sm focus:border-blue-500 focus:outline-none ${triggerClassName}`}
      >
        <span
          className={`min-w-0 truncate ${selected && selected.value !== "" ? "text-gray-800" : "text-gray-400"}`}
        >
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown size={14} className="text-gray-400" />
      </button>

      {/* DROPDOWN */}
      {open && (
        <div
          className={`absolute left-0 top-full z-50 mt-1 w-max min-w-full max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-2xl ${menuClassName}`}
        >
          {/* SEARCH */}
          {searchable && (
            <div className="border-b border-gray-100 p-2">
              <div className="flex items-center gap-2 px-2 py-1 bg-gray-50 rounded border border-gray-200">
                <Search size={13} className="text-gray-400" />
                <input
                  autoFocus
                  type="search"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search..."
                  className="min-w-0 flex-1 bg-transparent text-sm focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* OPTIONS */}
          <ul className={`max-h-80 overflow-y-auto py-2 ${
            showScrollbar ? "" : "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          }`}>
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-xs text-gray-400 text-center">
                No results found
              </li>
            ) : (
              filtered.map((o) => (
                <li
                  key={o.value}
                  onClick={() => {
                    onChange?.(o.value, o);
                    setOpen(false);
                    setSearch("");
                  }}
                  className={`flex min-h-8 cursor-pointer items-center whitespace-nowrap px-3 py-1.5 text-xs hover:bg-gray-50 ${
                    o.value === value
                      ? "bg-blue-50 text-[#0146AD] font-medium"
                      : "text-gray-600"
                  }`}
                >
                  {o.label}
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
