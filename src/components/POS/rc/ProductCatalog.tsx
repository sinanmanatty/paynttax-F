import { useEffect, useMemo, useRef, useState } from "react";
import { Search, LayoutGrid, Grid3x3, Minus, Plus, UtensilsCrossed, Star, Flame } from "lucide-react";
import { groupProductsByVariant, isVariantGroup, type VariantGroup } from "../../../utils/productVariants";
import VariantPickerModal from "../VariantPickerModal";
import type { Bundle } from "../../../services/inventory/bundleService";
import type { PopularItem, MenuSection } from "../../../services/billing/restaurantMenuService";
import { currencySign, formatMoney } from "../../../utils/currency";
import { displayIncTaxPrice } from "../../../utils/addons";
import { comboSoldOut } from "../../../utils/soldOut";

// Same is_inventory_tracked fallback formula used in pos.tsx/ProductGrid --
// service/non-inventory items never show a stock badge or dim overlay.
function isStockTracked(product: any): boolean {
  return (
    product.is_inventory_tracked ??
    (!product.is_non_inventory && String(product.item_type || "product").toLowerCase() !== "service")
  );
}

function getStockStatus(product: any): "out" | "low" | null {
  if (product.is_sold_out) return "out";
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
  { key: "compact", label: "Compact", hint: "Smaller tiles, more per row", colsClass: "grid-cols-2 @xs:grid-cols-3 @lg:grid-cols-4 @2xl:grid-cols-5", icon: Grid3x3 },
  { key: "normal", label: "Normal", hint: "Larger tiles, fewer per row", colsClass: "grid-cols-2 @sm:grid-cols-3 @2xl:grid-cols-4", icon: LayoutGrid },
];

// Rows visible before the grid needs to scroll -- both densities only
// differ in column count (same ProductCard, same row height), so one
// constant covers both. See useFixedRowHeight below for how this turns
// into a real pixel row height instead of the grid's natural content
// height, which previously cut row 3 off mid-card against KeypadBar
// (2026-09-04 bug report).
const VISIBLE_ROWS = 3;
const GRID_GAP_PX = 4; // gap-1

function useFixedRowHeight(containerRef: React.RefObject<HTMLDivElement | null>) {
  const [rowHeight, setRowHeight] = useState<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const recompute = () => {
      const available = el.clientHeight;
      if (available <= 0) return;
      const height = Math.floor((available - GRID_GAP_PX * (VISIBLE_ROWS - 1)) / VISIBLE_ROWS);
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
  categoryId: number | string;
  onAddItem: (product: any) => void;
  combos?: Bundle[];
  onAddCombo?: (bundle: Bundle, qty?: number) => void;
  showImages: boolean;
  favorites?: number[];
  onToggleFavorite?: (productId: number) => void;
  popularItems?: PopularItem[];
  sections?: MenuSection[];
  /** Shown instead of "No items found" when the (curated) menu has no products. */
  emptyMenuMessage?: string | null;
  /** True while the catalog request is still in flight (shows a loader, not "No items found"). */
  loading?: boolean;
};

export default function ProductCatalog({
  products,
  categoryId,
  onAddItem,
  combos = [],
  onAddCombo,
  showImages,
  favorites = [],
  onToggleFavorite,
  popularItems = [],
  sections = [],
  emptyMenuMessage = null,
  loading = false,
}: Props) {
  const [search, setSearch] = useState("");
  const [density, setDensity] = useState<Density>("normal");
  const activeDensity = DENSITY_OPTIONS.find((d) => d.key === density) ?? DENSITY_OPTIONS[1];
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const rowHeight = useFixedRowHeight(scrollContainerRef);

  const favSet = useMemo(() => new Set(favorites), [favorites]);
  const gone = useMemo(() => new Set<number>(products.filter((p) => p.is_sold_out).map((p) => p.id)), [products]);

  const filteredCombos = useMemo(() => {
    const q = normalize(search);
    return combos.filter((b) => {
      if (!b.is_active) return false;
      if (!q) return true;
      return (
        normalize(b.name).includes(q) ||
        normalize(b.barcode).includes(q) ||
        (b.items || []).some((it) => normalize(it.product_name).includes(q))
      );
    });
  }, [combos, search]);

  const isCombosOnly = categoryId === "combos";
  const isFavoritesOnly = categoryId === "favorites";
  const isPopularOnly = categoryId === "popular";

  const isSection = typeof categoryId === "string" && categoryId.startsWith("sec-");
  const selectedSection = useMemo(() => {
    if (!isSection) return null;
    const secId = Number(categoryId.replace("sec-", ""));
    return sections?.find((s) => s.id === secId) || null;
  }, [isSection, categoryId, sections]);

  const sectionProductOrderMap = useMemo(() => {
    if (!selectedSection) return null;
    const map = new Map<number, number>();
    selectedSection.product_ids.forEach((id, idx) => {
      map.set(id, idx);
    });
    return map;
  }, [selectedSection]);

  // Normal, Favorites & Custom Sections filter
  const filtered = useMemo(() => {
    if (isCombosOnly || isPopularOnly) return [];
    const q = normalize(search);
    const matched = products.filter((p) => {
      if (isService(p)) return false;
      if (isUnitTracked(p)) return false;

      if (isFavoritesOnly) {
        if (!favSet.has(p.id)) return false;
      } else if (selectedSection && sectionProductOrderMap) {
        if (!sectionProductOrderMap.has(p.id)) return false;
      } else if (categoryId !== "all") {
        if (p.category_id !== categoryId) return false;
      }

      if (!q) return true;
      return normalize(p.name).includes(q) || normalize(p.product_code).includes(q);
    });

    if (selectedSection && sectionProductOrderMap) {
      matched.sort((a, b) => {
        const orderA = sectionProductOrderMap.get(a.id) ?? 999999;
        const orderB = sectionProductOrderMap.get(b.id) ?? 999999;
        return orderA - orderB;
      });
    }

    return matched;
  }, [
    products,
    categoryId,
    search,
    isCombosOnly,
    isFavoritesOnly,
    isPopularOnly,
    favSet,
    selectedSection,
    sectionProductOrderMap,
  ]);

  const catalogItems = useMemo(() => groupProductsByVariant(filtered), [filtered]);

  // Popular products & combos resolution
  const popularResolved = useMemo(() => {
    if (!isPopularOnly) return { popularProds: [], popularCombosList: [] };
    const q = normalize(search);
    const prodMap = new Map(products.map((p) => [p.id, p]));
    const comboMap = new Map(combos.map((c) => [c.id, c]));

    const popularProds: any[] = [];
    const popularCombosList: Bundle[] = [];

    for (const item of popularItems) {
      if (item.is_bundle && item.bundle_id) {
        const combo = comboMap.get(item.bundle_id);
        if (combo && combo.is_active) {
          if (
            !q ||
            normalize(combo.name).includes(q) ||
            normalize(combo.barcode).includes(q) ||
            (combo.items || []).some((it) => normalize(it.product_name).includes(q))
          ) {
            popularCombosList.push(combo);
          }
        }
      } else if (!item.is_bundle && item.product_id) {
        const prod = prodMap.get(item.product_id);
        if (prod && !isService(prod) && !isUnitTracked(prod)) {
          if (!q || normalize(prod.name).includes(q) || normalize(prod.product_code).includes(q)) {
            popularProds.push({ ...prod, units_sold: item.units_sold });
          }
        }
      }
    }

    return { popularProds, popularCombosList };
  }, [isPopularOnly, popularItems, products, combos, search]);

  const [pickerGroup, setPickerGroup] = useState<VariantGroup | null>(null);

  const placeholderText = isCombosOnly
    ? "Search combos by name..."
    : isFavoritesOnly
    ? "Search favorites…"
    : isPopularOnly
    ? "Search popular items…"
    : "Search products or combos…";

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden p-2">
      <div className="mb-2 flex shrink-0 items-center gap-2">
        <div className="relative flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={placeholderText}
            className="h-9 w-full rounded-md border border-[#E0E0E0] bg-white pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-[#0D47A1]"
          />
        </div>

        {!isCombosOnly && (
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
        )}
      </div>

      <div ref={scrollContainerRef} className="@container min-h-0 flex-1 overflow-y-auto">
        {/* Combos View */}
        {isCombosOnly ? (
          filteredCombos.length === 0 ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center rounded-md border border-dashed border-[#E0E0E0] bg-white text-sm text-slate-400">
              <UtensilsCrossed size={32} className="mb-2 text-slate-300" />
              <span>No active combos found</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 @md:grid-cols-2 @3xl:grid-cols-3">
              {filteredCombos.map((combo) => (
                <ComboCard
                  key={combo.id}
                  combo={combo}
                  soldOut={comboSoldOut(combo, gone)}
                  onAdd={onAddCombo || (() => undefined)}
                />
              ))}
            </div>
          )
        ) : isPopularOnly ? (
          /* Popular View */
          popularResolved.popularProds.length === 0 && popularResolved.popularCombosList.length === 0 ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center rounded-md border border-dashed border-[#E0E0E0] bg-white text-sm text-slate-400">
              <Flame size={32} className="mb-2 text-rose-300" />
              <span>{search ? "No matching popular items found" : "No popular items found for the last 30 days"}</span>
            </div>
          ) : (
            <div className="space-y-3">
              {popularResolved.popularCombosList.length > 0 && onAddCombo && (
                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-orange-800">
                    <UtensilsCrossed size={14} className="text-orange-600" />
                    Popular Combos ({popularResolved.popularCombosList.length})
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 @md:grid-cols-2 @3xl:grid-cols-3">
                    {popularResolved.popularCombosList.map((combo) => (
                      <ComboCard
                        key={combo.id}
                        combo={combo}
                  soldOut={comboSoldOut(combo, gone)}
                        onAdd={onAddCombo}
                      />
                    ))}
                  </div>
                </div>
              )}

              {popularResolved.popularProds.length > 0 && (
                <div>
                  {popularResolved.popularCombosList.length > 0 && (
                    <div className="mb-2 mt-4 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                      <Flame size={14} className="text-rose-500" />
                      Popular Products ({popularResolved.popularProds.length})
                    </div>
                  )}
                  <div
                    className={`grid ${activeDensity.colsClass} gap-1`}
                    style={rowHeight ? { gridAutoRows: `${rowHeight}px` } : undefined}
                  >
                    {popularResolved.popularProds.map((prod) => (
                      <ProductCard
                        key={prod.id}
                        product={prod}
                        onAdd={onAddItem}
                        showImage={showImages}
                        isFavorite={favSet.has(prod.id)}
                        onToggleFavorite={onToggleFavorite}
                        unitsSold={prod.units_sold}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        ) : isFavoritesOnly && catalogItems.length === 0 ? (
          /* Favorites Empty View */
          <div className="flex min-h-[360px] flex-col items-center justify-center rounded-md border border-dashed border-[#E0E0E0] bg-white text-sm text-slate-400">
            <Star size={32} className="mb-2 text-amber-300" />
            <span>{search ? "No matching favorites found" : "No favorites added yet. Click the star on any product to add it."}</span>
          </div>
        ) : (
          /* Standard / Favorites Catalog View */
          <div className="space-y-3">
            {/* If searching in All and matching combos exist, show a Combos bar */}
            {search && filteredCombos.length > 0 && onAddCombo && !isFavoritesOnly && (
              <div className="rounded-lg border border-orange-200 bg-orange-50/40 p-2.5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-orange-800">
                    <UtensilsCrossed size={14} className="text-orange-600" />
                    Matching Combos ({filteredCombos.length})
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 @md:grid-cols-2 @3xl:grid-cols-3">
                  {filteredCombos.map((combo) => (
                    <ComboCard
                      key={combo.id}
                      combo={combo}
                  soldOut={comboSoldOut(combo, gone)}
                      onAdd={onAddCombo}
                    />
                  ))}
                </div>
              </div>
            )}

            {filtered.length === 0 && (!search || filteredCombos.length === 0) ? (
              <div className="flex min-h-[360px] items-center justify-center rounded-md border border-dashed border-[#E0E0E0] bg-white text-sm text-slate-400">
                {loading && products.length === 0
                  ? "Loading menu…"
                  : emptyMenuMessage && products.length === 0
                    ? emptyMenuMessage
                    : "No items found"}
              </div>
            ) : filtered.length > 0 ? (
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
                        is_sold_out: item.variants.every((v: any) => v.is_sold_out),
                        is_non_inventory: !isGroupOutOfStock(item),
                        stock: 0,
                      }}
                      onAdd={() => setPickerGroup(item)}
                      showImage={showImages}
                      priceLabel="From "
                    />
                  ) : (
                    <ProductCard
                      key={item.id}
                      product={item}
                      onAdd={onAddItem}
                      showImage={showImages}
                      isFavorite={favSet.has(item.id)}
                      onToggleFavorite={onToggleFavorite}
                    />
                  ),
                )}
              </div>
            ) : null}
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

function ComboCard({
  combo,
  soldOut,
  onAdd,
}: {
  combo: Bundle;
  /** Dishes of the combo that are sold out; with any of them the combo cannot be sold. */
  soldOut: string[];
  onAdd: (b: Bundle, qty: number) => void;
}) {
  const [qty, setQty] = useState(1);
  const items = combo.items || [];

  return (
    <div className={`flex flex-col justify-between rounded-xl border border-orange-200 bg-gradient-to-b from-orange-50/30 to-white p-3 shadow-xs transition hover:border-orange-400 hover:shadow-md ${soldOut.length ? "opacity-60" : ""}`}>
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-orange-700">
                Combo
              </span>
              <h3 className="truncate text-sm font-bold text-[#081b3f]" title={combo.name}>
                {combo.name}
              </h3>
            </div>
          </div>
          <span className="shrink-0 text-sm font-extrabold text-emerald-600">
            {currencySign()}{formatMoney(Number(combo.price || 0))}
          </span>
        </div>

        {/* Included products */}
        <div className="mt-2 space-y-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Included ({items.length}):
          </span>
          <div className="flex flex-wrap gap-1">
            {items.map((it, idx) => (
              <span
                key={idx}
                className="inline-flex items-center rounded bg-slate-50 border border-slate-200/80 px-1.5 py-0.5 text-[11px] font-medium text-slate-700"
              >
                <span className="font-bold text-orange-600 mr-1">{it.qty}×</span>
                {it.product_name || `Item #${it.product_id}`}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
        {/* Quantity Selection */}
        <div className="flex items-center gap-0.5 rounded-md border border-slate-200 bg-white p-0.5">
          <button
            type="button"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            className="flex h-7 w-7 items-center justify-center rounded text-slate-600 hover:bg-slate-100 active:bg-slate-200"
            title="Decrease quantity"
          >
            <Minus size={12} />
          </button>
          <span className="w-6 text-center text-xs font-bold text-slate-800">{qty}</span>
          <button
            type="button"
            onClick={() => setQty((q) => q + 1)}
            className="flex h-7 w-7 items-center justify-center rounded text-slate-600 hover:bg-slate-100 active:bg-slate-200"
            title="Increase quantity"
          >
            <Plus size={12} />
          </button>
        </div>

        {/* Add Button */}
        <button
          type="button"
          disabled={soldOut.length > 0}
          title={soldOut.length ? `Sold out: ${soldOut.join(", ")}` : undefined}
          onClick={() => {
            onAdd(combo, qty);
            setQty(1);
          }}
          className="disabled:cursor-not-allowed disabled:bg-slate-400 flex-1 h-8 rounded-md bg-[#0D47A1] px-2.5 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-[#0a3880] active:scale-95 shadow-xs"
        >
          {soldOut.length ? "Sold out" : <>Add • {currencySign()}{formatMoney(Number(combo.price || 0) * qty)}</>}
        </button>
      </div>
    </div>
  );
}

function ProductCard({
  product,
  onAdd,
  showImage,
  priceLabel = "",
  isFavorite = false,
  onToggleFavorite,
  unitsSold,
}: {
  product: any;
  onAdd: (p: any) => void;
  showImage: boolean;
  priceLabel?: string;
  isFavorite?: boolean;
  onToggleFavorite?: (productId: number) => void;
  unitsSold?: number;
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
      title={isOut ? `${name} — ${product.is_sold_out ? "Sold out" : "Out of stock"}` : `Add ${name} to cart`}
      className={`group relative flex h-full flex-col overflow-hidden rounded-lg border border-[#E0E0E0] bg-white text-left transition hover:-translate-y-0.5 hover:border-[#0D47A1]/40 hover:shadow-md active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D47A1] ${stockLineClass(stockStatus)} ${isOut ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
    >
      {/* Star button for toggling favorite */}
      {onToggleFavorite && typeof product.id === "number" && (
        <span
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(product.id);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.stopPropagation();
              onToggleFavorite(product.id);
            }
          }}
          title={isFavorite ? "Remove from favorites" : "Add to favorites"}
          className="absolute top-1.5 right-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-white/85 backdrop-blur-xs shadow-xs hover:bg-white active:scale-90 transition text-slate-400 hover:text-amber-500 cursor-pointer"
        >
          <Star
            size={13}
            className={isFavorite ? "fill-amber-400 text-amber-500" : "hover:fill-amber-200"}
          />
        </span>
      )}

      {unitsSold !== undefined && unitsSold > 0 && (
        <span className="absolute top-1.5 left-1.5 z-10 rounded bg-rose-500/90 px-1.5 py-0.5 text-[9px] font-extrabold text-white shadow-xs">
          {unitsSold} sold
        </span>
      )}

      {showImage && (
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
        {product.is_sold_out && (
          <span className="self-start rounded bg-red-600 px-1.5 py-px text-[10px] font-extrabold uppercase text-white">Sold out</span>
        )}
        {Number(product.price || 0) > 0 ? (
          <p className="text-sm font-extrabold text-emerald-600">{priceLabel}{currencySign()}{formatMoney(displayIncTaxPrice(product))}</p>
        ) : (
          <p className="text-sm font-bold text-amber-600" data-testid="price-not-set">Price not set</p>
        )}
      </div>
    </button>
  );
}
