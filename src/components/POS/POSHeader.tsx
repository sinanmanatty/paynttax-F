import { useState } from "react";
import type { RefObject } from "react";

type Props = {
  /** Omitted when the account may not create items (no ITEM permission). */
  onAddItem?: () => void;
  search: string;
  setSearch: (value: string) => void;
  /** Called with the scanned value on Enter. Exact-match lookup happens in
   * the parent (POS) against the loaded product list; this component just
   * owns the input box, clears it, and keeps focus for continuous scanning. */
  onScan: (barcode: string) => void | Promise<void>;
  /** Owned by the parent (POS) so it can restore focus here after clicks on
   * "dead space" elsewhere on the page (physical scanners need this field
   * focused continuously) -- see the click-refocus effect in pos.tsx. */
  scanInputRef: RefObject<HTMLInputElement | null>;
};

export default function POSHeader({
  onAddItem,
  search,
  setSearch,
  onScan,
  scanInputRef,
}: Props) {
  const [scanValue, setScanValue] = useState("");

  const handleScanKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const value = scanValue.trim();
    if (value) {
      onScan(value);
    }
    // Clear + refocus regardless of hit/miss so scanning can continue
    // without any mouse interaction.
    setScanValue("");
    scanInputRef.current?.focus();
  };

  return (
    <div className="rounded-md border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-3">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-700">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="m21 21-4.35-4.35M10.8 18a7.2 7.2 0 1 1 0-14.4 7.2 7.2 0 0 1 0 14.4Z" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Item Name..."
            className="h-11 w-full cursor-text rounded-md border border-slate-300 bg-white pl-14 pr-4 text-base caret-[#0146AD] outline-none placeholder:text-slate-400 focus:border-[#0146AD]"
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-full sm:w-64">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-700">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M3 5v14M7 5v14M11 5v9M15 5v14M19 5v9M11 17v2M19 17v2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </span>
            <input
              ref={scanInputRef}
              value={scanValue}
              onChange={(e) => setScanValue(e.target.value)}
              onKeyDown={handleScanKeyDown}
              placeholder="Scan barcode..."
              title="Scan or type a product or Combo barcode, then press Enter"
              className="h-11 w-full rounded-md border border-slate-300 bg-white pl-11 pr-3 text-base outline-none placeholder:text-slate-400 focus:border-[#0146AD]"
            />
          </div>

          {onAddItem && (
            <button
              type="button"
              onClick={onAddItem}
              title="Create a new product"
              className="h-10 shrink-0 rounded-md bg-[#0146AD] px-6 text-sm font-bold text-white transition hover:bg-[#003f98]"
            >
              Add Item
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
