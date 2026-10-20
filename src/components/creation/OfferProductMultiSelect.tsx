import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";

export type OfferProductOption = {
  id: number;
  name: string;
  code?: string | null;
  barcode?: string | null;
};

type Props = {
  label: string;
  help: string;
  products: OfferProductOption[];
  selectedIds: number[];
  onChange: (ids: number[]) => void;
};

export default function OfferProductMultiSelect({ label, help, products, selectedIds, onChange }: Props) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const selected = products.filter((product) => selectedIds.includes(product.id));
  const matches = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((product) =>
      !selectedIds.includes(product.id) &&
      [product.name, product.code, product.barcode]
        .some((value) => String(value || "").toLowerCase().includes(query)),
    ).slice(0, 30);
  }, [products, search, selectedIds]);

  useEffect(() => {
    const closeOutside = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", closeOutside);
    return () => document.removeEventListener("mousedown", closeOutside);
  }, []);

  return (
    <div ref={root} className="min-w-0 space-y-2">
      <label className="label" htmlFor={`offer-products-${label}`}>{label}</label>
      <p className="text-xs text-gray-500">{help}</p>
      <div className="relative">
        <Search size={15} className="pointer-events-none absolute left-3 top-2.5 text-gray-400" />
        <input
          id={`offer-products-${label}`}
          className="input w-full min-w-0 pl-9"
          value={search}
          onChange={(event) => { setSearch(event.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder="Search products by name, code, or barcode"
          autoComplete="off"
        />
        {open && (
          <div className="absolute left-0 right-0 z-30 mt-1 max-h-52 overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg">
            {matches.length ? matches.map((product) => (
              <button
                key={product.id}
                type="button"
                className="flex w-full min-w-0 flex-col px-3 py-2 text-left text-sm hover:bg-blue-50"
                onClick={() => {
                  onChange([...selectedIds, product.id]);
                  setSearch("");
                  setOpen(false);
                }}
              >
                <span className="truncate">{product.name}</span>
                {(product.code || product.barcode) && (
                  <span className="truncate text-xs text-gray-500">
                    {[product.code, product.barcode].filter(Boolean).join(" · ")}
                  </span>
                )}
              </button>
            )) : <p className="px-3 py-2 text-xs text-gray-500">No matching products</p>}
          </div>
        )}
      </div>
      {selected.length > 0 && (
        <div className="flex min-w-0 flex-wrap gap-2" aria-label={`Selected ${label.toLowerCase()}`}>
          {selected.map((product) => (
            <span key={product.id} className="inline-flex max-w-full items-center gap-2 rounded-lg bg-blue-50 px-2 py-1 text-xs text-blue-900">
              <span className="truncate">{product.name}</span>
              <button
                type="button"
                className="shrink-0 rounded p-0.5 hover:bg-blue-100"
                aria-label={`Remove ${product.name}`}
                onClick={() => onChange(selectedIds.filter((id) => id !== product.id))}
              ><X size={13} /></button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
