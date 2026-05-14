type Props = {
  onAddItem: () => void;
  onFullscreen: () => void;

  isFullscreen: boolean;
  search: string;
  setSearch: (value: string) => void;

  selectedCategory: string;
  setSelectedCategory: (value: string) => void;

  categories: string[];
};

export default function POSHeader({
  onAddItem,
  onFullscreen,
  isFullscreen,
  search,
  setSearch,
  selectedCategory,
  setSelectedCategory,
  categories,
}: Props) {

  return (

    <div className="flex gap-2 mb-3">

      {/* SEARCH */}
      <input
        value={search}
        onChange={(e) =>
          setSearch(e.target.value)
        }
        placeholder="Search item..."
        className="flex-1 border border-gray-300 rounded-md px-3 py-2 text-sm bg-white"
      />

      {/* CATEGORY */}
      <select
        value={selectedCategory}
        onChange={(e) =>
          setSelectedCategory(e.target.value)
        }
        className="border border-gray-300 px-4 rounded-md text-sm bg-white min-w-[180px]"
      >

        <option value="">
          All Categories
        </option>

        {categories.map((cat) => (
          <option
            key={cat}
            value={cat}
          >
            {cat}
          </option>
        ))}

      </select>

      <button
        onClick={onFullscreen}
        className="bg-gray-800 text-white px-4 rounded-md text-sm"
      >
        {isFullscreen
          ? "Exit Fullscreen"
          : "Fullscreen"}
      </button>

      {/* ADD ITEM */}
      <button
        onClick={onAddItem}
        className="bg-[#0146AD] text-white px-5 rounded-md text-sm"
      >
        Add Item
      </button>

    </div>
  );
}