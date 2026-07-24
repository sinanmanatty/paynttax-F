type Props = {
  onAddItem: () => void;
  search: string;
  setSearch: (value: string) => void;
};

export default function POSHeader({
  onAddItem,
  search,
  setSearch,
}: Props) {
  return (
    <div className="rounded-md border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-3 px-4 py-3">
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
            className="h-11 w-full rounded-md border border-slate-300 bg-white pl-14 pr-4 text-base outline-none placeholder:text-slate-400 focus:border-[#0146AD]"
          />
        </div>

        <button
          type="button"
          onClick={onAddItem}
          className="h-10 rounded-md bg-[#0146AD] px-6 text-sm font-bold text-white transition hover:bg-[#003f98]"
        >
          Add Item
        </button>
      </div>
    </div>
  );
}
