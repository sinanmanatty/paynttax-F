// components/common/SearchableSelect.tsx

import { useState, useRef, useEffect } from "react";
import { ChevronDown, Search } from "lucide-react";

interface Option {
  value: number | string;
  label: string;
}

interface Props {
  options: Option[];
  placeholder?: string;
  value?: number | string | null;
  onChange?: (value: number | string, option: Option) => void;
  searchable?: boolean;
  className?: string;
  triggerClassName?: string;
  menuClassName?: string;
}

export default function SearchableSelect({
  options,
  placeholder = "Select...",
  value,
  onChange,
  searchable = true,
  className = "",
  triggerClassName = "",
  menuClassName = "",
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
        type="button"
        onClick={() => setOpen(!open)}
        className={`flex h-9 w-full min-w-0 items-center justify-between rounded-lg border border-gray-300 bg-white px-3 text-sm focus:border-blue-500 focus:outline-none ${triggerClassName}`}
      >
        <span
          className={`min-w-0 truncate ${selected ? "text-gray-800" : "text-gray-400"}`}
        >
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown size={14} className="text-gray-400" />
      </button>

      {/* DROPDOWN */}
      {open && (
        <div
          className={`absolute inset-x-0 z-50 mt-1 w-full min-w-0 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg ${menuClassName}`}
        >
          {/* SEARCH */}
          {searchable && (
            <div className="border-b border-gray-100 p-2">
              <div className="flex items-center gap-2 px-2 py-1 bg-gray-50 rounded border border-gray-200">
                <Search size={13} className="text-gray-400" />
                <input
                  autoFocus
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search..."
                  className="min-w-0 flex-1 bg-transparent text-sm focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* OPTIONS */}
          <ul className="max-h-52 overflow-y-auto py-1">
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
                  className={`flex min-h-11 cursor-pointer items-center break-words px-3 py-2 text-sm hover:bg-blue-50 hover:text-blue-700 ${
                    o.value === value
                      ? "bg-blue-50 text-blue-700 font-medium"
                      : "text-gray-700"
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
