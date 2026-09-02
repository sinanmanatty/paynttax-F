import { useMemo, useState } from "react";
import { Search, LayoutGrid, Grid3x3 } from "lucide-react";

// Same is_inventory_tracked fallback formula used in pos.tsx/ProductGrid --
// service/non-inventory items never show a stock badge or dim overlay.
function isStockTracked(product: any): boolean {
  return (
    product.is_inventory_tracked ??
    (!product.is_non_inventory && String(product.item_type || "product").toLowerCase() !== "service")
  );
}

function getStockStatus(product: any): "out" | "low" | null {
  if (!isStockTracked(product)) return null;
  const stock = Number(product.stock) || 0;
  if (stock <= 0) return "out";
  if (stock < 5) return "low";
  return null;
}

// KOT/kitchen ticketing is a physical-item concept -- services (AC Repair,
// consultation fees, etc.) have nothing for the kitchen to prep and are
// already hard-blocked from KOT server-side (see project memory: services
// hard-blocked from KOT, backend+frontend). Filtered out of the catalog
// entirely here rather than shown-then-rejected.
function isService(product: any): boolean {
  return String(product.item_type || "product").toLowerCase() === "service";
}

const normalize = (v: any) => String(v || "").trim().toLowerCase();

// Stock indicator is a colored line down the card's left edge -- no
// per-product placeholder colors, no text badges. In-stock items get no
// line at all.
function stockLineClass(status: "out" | "low" | null): string {
  if (status === "out") return "border-l-2 border-l-red-500";
  if (status === "low") return "border-l-2 border-l-amber-400";
  return "";
}

type Density = "compact" | "normal";

// Literal class strings (not interpolated) so Tailwind's scanner picks
// them up -- two direct layout buttons, no dropdown, no list view.
const DENSITY_OPTIONS: { key: Density; label: string; hint: string; colsClass: string; icon: typeof Grid3x3 }[] = [
  { key: "compact", label: "Compact", hint: "6 per row", colsClass: "grid-cols-6", icon: Grid3x3 },
  { key: "normal", label: "Normal", hint: "5 per row", colsClass: "grid-cols-5", icon: LayoutGrid },
];

type Props = {
  products: any[];
  categoryId: number | "all";
  onAddItem: (product: any) => void;
  showImages: boolean;
};

// Owns its own search box -- separate from TopNav's "Search KOT / Bill"
// field, which searches existing orders, not the catalog. Matches by
// product name or product_code (code still searchable even though the
// card no longer displays it).
export default function ProductCatalog({ products, categoryId, onAddItem, showImages }: Props) {
  const [search, setSearch] = useState("");
  const [density, setDensity] = useState<Density>("normal");
  const activeDensity = DENSITY_OPTIONS.find((d) => d.key === density) ?? DENSITY_OPTIONS[1];

  const filtered = useMemo(() => {
    const q = normalize(search);
    return products.filter((p) => {
      if (isService(p)) return false;
      const matchesCategory = categoryId === "all" || p.category_id === categoryId;
      if (!matchesCategory) return false;
      if (!q) return true;
      return normalize(p.name).includes(q) || normalize(p.product_code).includes(q);
    });
  }, [products, categoryId, search]);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden p-2">
      <div className="mb-2 flex shrink-0 items-center gap-2">
        <div className="relative flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products by name or code…"
            className="h-9 w-full rounded-md border border-[#E0E0E0] bg-white pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-[#0D47A1]"
          />
        </div>

        <div className="flex shrink-0 gap-1 rounded-md border border-[#E0E0E0] bg-white p-1">
          {DENSITY_OPTIONS.map((option) => {
            const Icon = option.icon;
            const active = density === option.key;
            return (
              <button
                key={option.key}
                type="button"
                onClick={() => setDensity(option.key)}
                title={`${option.label} — ${option.hint}`}
                aria-pressed={active}
                className={`flex h-7 w-7 items-center justify-center rounded ${
                  active ? "bg-[#0D47A1] text-white" : "text-slate-400 hover:bg-slate-50"
                }`}
              >
                <Icon size={15} />
              </button>
            );
          })}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="flex min-h-[360px] items-center justify-center rounded-md border border-dashed border-[#E0E0E0] bg-white text-sm text-slate-400">
            No items found
          </div>
        ) : (
          <div className={`grid ${activeDensity.colsClass} gap-1`}>
            {filtered.map((product) => (
              <ProductCard key={product.id} product={product} onAdd={onAddItem} showImage={showImages} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ProductCard({
  product,
  onAdd,
  showImage,
}: {
  product: any;
  onAdd: (p: any) => void;
  showImage: boolean;
}) {
  const [imgOk, setImgOk] = useState(Boolean(product.image_url));
  const stockStatus = getStockStatus(product);
  const isOut = stockStatus === "out";
  const name = product.name || product.product_name || "Item";

  return (
    <button
      type="button"
      onClick={() => onAdd(product)}
      disabled={isOut}
      title={isOut ? `${name} — Out of stock` : `Add ${name} to cart`}
      className={`group relative flex flex-col overflow-hidden rounded-lg border border-[#E0E0E0] bg-white text-left transition hover:-translate-y-0.5 hover:border-[#0D47A1]/40 hover:shadow-md active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D47A1] ${stockLineClass(stockStatus)} ${isOut ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
    >
      {showImage && (
        <div className="relative h-24 w-full shrink-0 overflow-hidden bg-slate-100">
          {imgOk && product.image_url ? (
            <img
              src={product.image_url}
              alt={name}
              className="h-full w-full object-cover"
              onError={() => setImgOk(false)}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-slate-300">
              {String(name).charAt(0).toUpperCase()}
            </div>
          )}
        </div>
      )}

      <div
        className={`flex flex-col justify-center gap-1 px-2.5 ${
          showImage ? "py-1.5" : "min-h-[84px] py-4"
        }`}
      >
        <p className="line-clamp-1 text-sm font-bold text-slate-900">
          {name}
        </p>
        <p className="text-sm font-extrabold text-emerald-600">₹{Number(product.price || 0).toFixed(2)}</p>
      </div>
    </button>
  );
}
