import { useEffect, useMemo, useRef, useState } from "react";
import { Search, LayoutGrid, Grid3x3 } from "lucide-react";
import { groupProductsByVariant, isVariantGroup, type VariantGroup } from "../../../utils/productVariants";
import VariantPickerModal from "../VariantPickerModal";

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

// A variant group (Half/Full/Quarter siblings, see productVariants.ts) is
// out of stock only when EVERY sibling variant is -- not a raw stock sum,
// which would wrongly flag a group containing a non-inventory size
// (always available) as unavailable.
function isGroupOutOfStock(group: VariantGroup): boolean {
  return group.variants.every((v: any) => getStockStatus(v) === "out");
}

// KOT/kitchen ticketing is a physical-item concept -- services (AC Repair,
// consultation fees, etc.) have nothing for the kitchen to prep and are
// already hard-blocked from KOT server-side (see project memory: services
// hard-blocked from KOT, backend+frontend). Filtered out of the catalog
// entirely here rather than shown-then-rejected.
function isService(product: any): boolean {
  return String(product.item_type || "product").toLowerCase() === "service";
}

// Phase 3D -- a serial/IMEI-tracked electronics product has no
// InventoryUnit selection step anywhere in the KOT flow (KOT deducts
// stock at creation time with no unit picker at all -- see
// repository/billing/KotRepository.py::create_kot), and is hard-blocked
// server-side for the identical reason (assert_no_unit_tracked_items in
// repository/inventory/productRepository.py). Filtered out of the
// catalog entirely here, same "shown-then-rejected is worse than never
// shown" convention as isService above -- a cashier should never be able
// to tap a phone/IMEI item onto a KOT ticket at all, on this screen.
function isUnitTracked(product: any): boolean {
  const mode = String(product.tracking_mode || "quantity").toLowerCase();
  return mode === "serial" || mode === "imei";
}

// Batch-tracked products (requires_batch=true) have no batch-selection step in
// the KOT flow (no batch_id on a KOT line), and are hard-blocked server-side
// at KOT creation. Same "never shown" convention as isUnitTracked above.
function isBatchTracked(product: any): boolean {
  return product.requires_batch === true;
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
  { key: "compact", label: "Compact", hint: "5 per row", colsClass: "grid-cols-5", icon: Grid3x3 },
  { key: "normal", label: "Normal", hint: "4 per row", colsClass: "grid-cols-4", icon: LayoutGrid },
];

// Rows visible before the grid needs to scroll -- both densities only
// differ in column count (same ProductCard, same row height), so one
// constant covers both. See useFixedRowHeight below for how this turns
// into a real pixel row height instead of the grid's natural content
// height, which previously cut row 3 off mid-card against KeypadBar
// (2026-09-04 bug report).
const VISIBLE_ROWS = 3;
const GRID_GAP_PX = 4; // gap-1

// Sizes the grid's rows so exactly VISIBLE_ROWS fit the scroll
// container's actual height with no partial row peeking above the fold --
// previously the grid just used each card's natural (image+text) height,
// which rarely divided evenly into the available space, so the 3rd row
// was cut off mid-card by KeypadBar below instead of either fully showing
// or fully scrolling. Rows beyond VISIBLE_ROWS reuse the same computed
// height and still scroll normally (overflow-y-auto on the container is
// untouched) -- this only fixes the height *each* row gets, not how many
// rows exist.
function useFixedRowHeight(containerRef: React.RefObject<HTMLDivElement | null>) {
  const [rowHeight, setRowHeight] = useState<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const recompute = () => {
      const available = el.clientHeight;
      if (available <= 0) return;
      const height = Math.floor((available - GRID_GAP_PX * (VISIBLE_ROWS - 1)) / VISIBLE_ROWS);
      // Sanity floor -- on a very short viewport, forcing 3 rows into too
      // little space would squash cards illegibly. Below that, fall back
      // to natural (auto) row sizing -- content just scrolls sooner, same
      // as before this fix, rather than rendering unreadable cards.
      setRowHeight(height >= 84 ? height : null);
    };

    recompute();
    const observer = new ResizeObserver(recompute);
    observer.observe(el);
    return () => observer.disconnect();
  }, [containerRef]);

  return rowHeight;
}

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
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const rowHeight = useFixedRowHeight(scrollContainerRef);

  const filtered = useMemo(() => {
    const q = normalize(search);
    return products.filter((p) => {
      if (isService(p)) return false;
      if (isUnitTracked(p)) return false;
      if (isBatchTracked(p)) return false;
      const matchesCategory = categoryId === "all" || p.category_id === categoryId;
      if (!matchesCategory) return false;
      if (!q) return true;
      return normalize(p.name).includes(q) || normalize(p.product_code).includes(q);
    });
  }, [products, categoryId, search]);

  // Distinct-SKU portion sizes (Quarter/Half/Full) share a
  // variant_group_key -- collapse siblings into one tile + size picker
  // instead of showing every SKU as its own button. See utils/productVariants.ts.
  const catalogItems = useMemo(() => groupProductsByVariant(filtered), [filtered]);
  const [pickerGroup, setPickerGroup] = useState<VariantGroup | null>(null);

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
                className={`flex h-11 w-11 items-center justify-center rounded transition ${
                  active ? "bg-[#0D47A1] text-white" : "text-slate-400 hover:bg-slate-50 active:bg-slate-100"
                }`}
              >
                <Icon size={15} />
              </button>
            );
          })}
        </div>
      </div>

      <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="flex min-h-[360px] items-center justify-center rounded-md border border-dashed border-[#E0E0E0] bg-white text-sm text-slate-400">
            No items found
          </div>
        ) : (
          <div
            className={`grid ${activeDensity.colsClass} gap-1`}
            style={rowHeight ? { gridAutoRows: `${rowHeight}px` } : undefined}
          >
            {catalogItems.map((item) =>
              isVariantGroup(item) ? (
                <ProductCard
                  key={`group-${item.groupKey}`}
                  product={{
                    id: `group-${item.groupKey}`,
                    name: item.displayName,
                    price: item.fromPrice,
                    image_url: item.variants[0]?.image_url,
                    // Group tile is non-inventory (no out-of-stock/low
                    // styling on the ambiguous collapsed button) UNLESS
                    // every sibling variant is actually out of stock, in
                    // which case it's marked tracked+empty so the normal
                    // ProductCard out-of-stock disable/label kicks in
                    // (2026-09-08 fix -- was unconditionally non_inventory,
                    // so a fully-out group still looked orderable).
                    is_non_inventory: !isGroupOutOfStock(item),
                    stock: 0,
                  }}
                  onAdd={() => setPickerGroup(item)}
                  showImage={showImages}
                  priceLabel="From "
                />
              ) : (
                <ProductCard key={item.id} product={item} onAdd={onAddItem} showImage={showImages} />
              ),
            )}
          </div>
        )}
      </div>

      <VariantPickerModal
        open={Boolean(pickerGroup)}
        displayName={pickerGroup?.displayName ?? ""}
        variants={pickerGroup?.variants ?? []}
        onSelect={onAddItem}
        onClose={() => setPickerGroup(null)}
      />
    </div>
  );
}

function ProductCard({
  product,
  onAdd,
  showImage,
  priceLabel = "",
}: {
  product: any;
  onAdd: (p: any) => void;
  showImage: boolean;
  priceLabel?: string;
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
      className={`group relative flex h-full flex-col overflow-hidden rounded-lg border border-[#E0E0E0] bg-white text-left transition hover:-translate-y-0.5 hover:border-[#0D47A1]/40 hover:shadow-md active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D47A1] ${stockLineClass(stockStatus)} ${isOut ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
    >
      {showImage && (
        // flex-1 (not a fixed h-24) -- stretches to fill whatever row
        // height the grid gives this card (see useFixedRowHeight above),
        // shrinking gracefully on a shorter viewport instead of the fixed
        // image height forcing the card taller than its grid row and
        // getting clipped.
        <div className="relative min-h-0 w-full flex-1 shrink-0 overflow-hidden bg-slate-100">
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
          showImage ? "shrink-0 py-1.5" : "flex-1 py-2"
        }`}
      >
        <p className="line-clamp-1 text-sm font-bold text-slate-900">
          {name}
        </p>
        <p className="text-sm font-extrabold text-emerald-600">{priceLabel}₹{Number(product.price || 0).toFixed(2)}</p>
      </div>
    </button>
  );
}
