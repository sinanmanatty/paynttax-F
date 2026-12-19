import { isSameCategory } from "./posHelpers";

export function CategorySection({
  categorySearch,
  setCategorySearch,
  categoryOptions,
  selectedCategory,
  onSelectCategory,
  totalCount,
}: {
  categorySearch: string;
  setCategorySearch: (value: string) => void;
  categoryOptions: { key: string; name: string; count: number }[];
  selectedCategory: string;
  onSelectCategory: (value: string) => void;
  totalCount: number;
}) {
  const term = categorySearch.trim().toLowerCase();
  const visibleCategories = categoryOptions.filter((category) =>
    category.name.toLowerCase().includes(term),
  );

  return (
    <aside className="h-full w-63.75 shrink-0 border-l border-r border-slate-200 bg-white p-3">
      <h2 className="mb-3 text-base font-bold text-[#081b3f]">Categories</h2>

      <div className="relative mb-3">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="m21 21-4.35-4.35M10.8 18a7.2 7.2 0 1 1 0-14.4 7.2 7.2 0 0 1 0 14.4Z"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        </span>
        <input
          value={categorySearch}
          onChange={(event) => setCategorySearch(event.target.value)}
          placeholder="Search category..."
          className="h-10 w-full cursor-text rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm caret-[#0146AD] outline-none placeholder:text-slate-400 focus:border-[#0146AD]"
        />
      </div>

      <div className="space-y-2 overflow-y-auto pb-3">
        {!term && (
          <button
            type="button"
            onClick={() => onSelectCategory("")}
            className={`flex w-full items-center justify-between rounded-md border px-3 py-2.5 text-left text-sm font-semibold transition ${
              selectedCategory === ""
                ? "border-[#0146AD] bg-[#0146AD] text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-[#0146AD] hover:text-[#0146AD]"
            }`}
          >
            <span>All Items</span>

            <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs">
              {totalCount}
            </span>
          </button>
        )}

        {visibleCategories.map((category) => (
          <button
            key={category.key}
            type="button"
            onClick={() => onSelectCategory(category.key)}
            className={`flex w-full items-center justify-between rounded-md border px-3 py-2.5 text-left text-sm font-semibold transition ${
              isSameCategory(selectedCategory, category.key)
                ? "border-[#0146AD] bg-[#0146AD] text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-[#0146AD] hover:text-[#0146AD]"
            }`}
          >
            <span className="truncate">{category.name}</span>

            <span className="ml-2 rounded-full bg-black/10 px-2 py-0.5 text-xs">
              {category.count}
            </span>
          </button>
        ))}

        {visibleCategories.length === 0 && (
          <div className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-400">
            No categories found
          </div>
        )}
      </div>
    </aside>
  );
}

// Same data/selection logic as CategorySection (search + select) but laid
// out as a horizontally-scrolling chip row for the mobile/tablet-portrait
// stacked layout, where a permanent vertical category sidebar would eat
// into the full-width product browsing area.
export function CategoryChipsBar({
  categorySearch,
  setCategorySearch,
  categoryOptions,
  selectedCategory,
  onSelectCategory,
  totalCount,
}: {
  categorySearch: string;
  setCategorySearch: (value: string) => void;
  categoryOptions: { key: string; name: string; count: number }[];
  selectedCategory: string;
  onSelectCategory: (value: string) => void;
  totalCount: number;
}) {
  const term = categorySearch.trim().toLowerCase();
  const visibleCategories = categoryOptions.filter((category) =>
    category.name.toLowerCase().includes(term),
  );

  return (
    <div className="border-b border-slate-200 bg-white px-2 pb-2 pt-2">
      <div className="relative mb-2">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="m21 21-4.35-4.35M10.8 18a7.2 7.2 0 1 1 0-14.4 7.2 7.2 0 0 1 0 14.4Z" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </span>
        <input
          value={categorySearch}
          onChange={(event) => setCategorySearch(event.target.value)}
          placeholder="Search category..."
          className="h-10 w-full cursor-text rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm caret-[#0146AD] outline-none placeholder:text-slate-400 focus:border-[#0146AD]"
        />
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {!term && (
          <button
            type="button"
            onClick={() => onSelectCategory("")}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2.5 text-sm font-semibold transition ${
              selectedCategory === ""
                ? "border-[#0146AD] bg-[#0146AD] text-white"
                : "border-slate-200 bg-white text-slate-700"
            }`}
          >
            <span>All Items</span>
            <span className="rounded-full bg-black/10 px-1.5 py-0.5 text-[11px]">
              {totalCount}
            </span>
          </button>
        )}

        {visibleCategories.map((category) => (
          <button
            key={category.key}
            type="button"
            onClick={() => onSelectCategory(category.key)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2.5 text-sm font-semibold transition ${
              isSameCategory(selectedCategory, category.key)
                ? "border-[#0146AD] bg-[#0146AD] text-white"
                : "border-slate-200 bg-white text-slate-700"
            }`}
          >
            <span className="max-w-[140px] truncate">{category.name}</span>
            <span className="rounded-full bg-black/10 px-1.5 py-0.5 text-[11px]">
              {category.count}
            </span>
          </button>
        ))}

        {term && visibleCategories.length === 0 && (
          <span className="shrink-0 text-sm text-slate-400">No categories found</span>
        )}
      </div>
    </div>
  );
}
