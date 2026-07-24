import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";

type Customer = {
  id: number | string;
  name: string;
  trn?: string;
  phone?: string;
  email?: string;
};

type Props = {
  customers: Customer[];
  value: string;          // customer_id
  displayValue?: string;  // customer_name (for display)
  onChange: (customer: Customer) => void;
  onClear: () => void;
  placeholder?: string;
  className?: string;
};

export default function CustomerSelect({
  customers,
  value,
  displayValue,
  onChange,
  onClear,
  placeholder = "Type to search",
  className = "",
}: Props) {
  const [query, setQuery] = useState(displayValue || "");
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync display name when parent changes it (e.g. pre-fill from source doc)
  useEffect(() => {
    setQuery(displayValue || "");
  }, [displayValue]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return customers.filter((c) =>
      c.name.toLowerCase().includes(q) ||
      (c.phone && c.phone.includes(q)) ||
      (c.trn && c.trn.toLowerCase().includes(q)),
    ).slice(0, 10);
  }, [customers, query]);

  const handleClear = () => {
    setQuery("");
    onClear();
    inputRef.current?.focus();
  };

  return (
    <div className={`relative ${className}`}>
      <div className="flex h-9 items-center rounded-lg border border-slate-300 bg-white px-3 focus-within:border-[#0146AD] focus-within:ring-1 focus-within:ring-[#0146AD]">
        <input
          ref={inputRef}
          value={query}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 140)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          className="flex-1 bg-transparent text-sm text-[#102c57] outline-none placeholder:text-slate-400"
        />
        {(query || value) && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClear}
            className="ml-1 shrink-0 text-slate-400 hover:text-slate-600"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 top-[calc(100%+6px)] z-50 max-h-56 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-[0_10px_24px_rgba(15,23,42,0.16)]">
          {filtered.length > 0 ? (
            filtered.map((c) => (
              <button
                key={c.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(c);
                  setQuery(c.name);
                  setOpen(false);
                }}
                className={`w-full px-4 py-2 text-left text-sm hover:bg-slate-50 ${
                  String(c.id) === String(value)
                    ? "bg-slate-100 font-semibold text-[#0146AD]"
                    : "text-[#102c57]"
                }`}
              >
                <span className="block">{c.name}</span>
                {c.phone && (
                  <span className="block text-[11px] text-slate-400">{c.phone}</span>
                )}
              </button>
            ))
          ) : (
            <div className="px-4 py-3 text-sm text-slate-400">
              {query ? "No customers found" : "Type to search"}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
