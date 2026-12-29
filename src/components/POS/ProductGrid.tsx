import { useMemo, useState } from "react";
import { Pencil } from "lucide-react";
import {
  groupProductsByVariant,
  isVariantGroup,
  type VariantGroup,
} from "../../utils/productVariants";
import VariantPickerModal from "./VariantPickerModal";
import type { Bundle } from "../../services/inventory/bundleService";
import { currencyCode, formatMoney } from "../../utils/currency";

// Same is_inventory_tracked fallback formula used in pos.tsx (isStockTracked) --
// service/non-inventory items never show a stock badge or dim overlay.
function isStockTracked(product: any): boolean {
  return (
    product.is_inventory_tracked ??
    (!product.is_non_inventory && String(product.item_type || "product").toLowerCase() !== "service")
  );
}

type StockStatus = "out" | "low" | "unknown" | null;

function getStockStatus(product: any): StockStatus {
  if (!isStockTracked(product)) return null;
  // null = the stock figure could not be loaded. Never present that as 0.
  if (product.stock === null) return "unknown";
  const stock = Number(product.stock) || 0;
  if (stock <= 0) return "out";
  if (stock < 5) return "low";
  // Well-stocked (>=5) shows no badge -- no green "In Stock" pill by design.
  return null;
}

// Bad/broken image_url (dead link, corrupted data URI) falls back to the
// letter tile instead of a broken-image icon. Own component so the error
// flag is per-card state, not fought over with React's reconciliation of
// the product list.
function ProductTileImage({
  src,
  alt,
  onError,
}: {
  src: string;
  alt: string;
  onError: () => void;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <img
      src={src}
      alt={alt}
      className="h-full w-full object-contain"
      onError={() => {
        setFailed(true);
        onError();
      }}
    />
  );
}

type Props = {
  products: any[];
  bundles?: Bundle[];
  onAddBundle?: (bundle: Bundle) => void | Promise<void>;
  addToCart: (product: any) => void | Promise<void>;
  layout: "compact" | "normal" | "large";
  onEditProduct: (product: any) => void;
  /** The price a new line of each item gets from a price list, by product id; absent means the item's own price. */
  listPrices?: Record<number, number>;
  /** True until the first product request has finished -- avoids a false "No items found". */
  loading?: boolean;
};

export default function ProductGrid({ products, bundles = [], onAddBundle, addToCart, layout, onEditProduct, listPrices, loading = false }: Props) {
  // Distinct-SKU portion model (Quarter/Half/Full, 2026-09-03) -- this grid
  // (used by the walk-in/kot-pay POS at pages/billing/pos.tsx) renders the
  // RAW flat product list from GET /product, same as it always did. Without
  // this grouping pass, three sibling rows sharing one variant_group_key
  // (e.g. "Chicken Mandi", "Chicken Mandi - Half", "Chicken Mandi - Full")
  // show up as three separate tiles -- collapsing them into one tile is
  // purely a render-time concern here, same grouping util already used by
  // RestaurantCafePOS's components/POS/rc/ProductCatalog.tsx and
  // pages/billing/kot-masters/KotPage.tsx, just not previously wired into
  // this older screen.
  const groupedItems = useMemo(() => groupProductsByVariant(products), [products]);
  const [pickerGroup, setPickerGroup] = useState<VariantGroup | null>(null);

  const layoutClass = {
    compact: {
      grid: "grid-cols-[repeat(auto-fill,minmax(124px,1fr))]",
      image: "h-[100px] text-xl",
      name: "text-[11px]",
      price: "text-xs",
      pad: "p-1.5",
    },
    normal: {
      grid: "grid-cols-[repeat(auto-fill,minmax(148px,1fr))]",
      image: "h-[118px] text-2xl",
      name: "text-xs",
      price: "text-xs",
      pad: "p-2",
    },
    large: {
      grid: "grid-cols-[repeat(auto-fill,minmax(176px,1fr))]",
      image: "h-[142px] text-3xl",
      name: "text-sm",
      price: "text-sm",
      pad: "p-2.5",
    },
  }[layout];

  if (products.length === 0 && bundles.length === 0) {
    return (
      <div className="flex min-h-[360px] items-center justify-center rounded-md border border-dashed border-slate-200 bg-white text-sm text-slate-400">
        {loading ? "Loading items..." : "No items found"}
      </div>
    );
  }

  return (
    <>
      <div className={`grid ${layoutClass.grid} gap-2.5`}>
        {bundles.map((bundle) => (
          <button
            key={`bundle-${bundle.id}`}
            type="button"
            title={`Add ${bundle.name} combo to cart`}
            onClick={() => onAddBundle?.(bundle)}
            className="group relative flex w-full cursor-pointer flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-[0_2px_4px_rgba(15,23,42,0.1)] transition hover:-translate-y-0.5 hover:border-[#0146AD]/40 hover:shadow-lg active:scale-95 focus-visible:ring-2 focus-visible:ring-[#0146AD]"
          >
            <span className="absolute left-1.5 top-1.5 z-10 rounded-full bg-[#0146AD] px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">Combo</span>
            <div className={`flex ${layoutClass.image} w-full items-center justify-center bg-slate-50 p-2 font-bold text-[#1e7592]`}>
              {bundle.name.charAt(0).toUpperCase()}
            </div>
            <div className={`flex flex-col gap-1 border-t border-slate-100 ${layoutClass.pad}`}>
              <p className={`${layoutClass.name} line-clamp-2 font-semibold uppercase leading-snug text-[#081b3f]`}>{bundle.name}</p>
              <p className="text-[10px] text-slate-500">{bundle.barcode}</p>
              <p className={`${layoutClass.price} font-extrabold text-[#0146AD]`}>{currencyCode()} {formatMoney(Number(bundle.price))}</p>
            </div>
          </button>
        ))}
        {groupedItems.map((item) => {
          if (isVariantGroup(item)) {
            const base =
              item.variants.find((v: any) => v.is_base_variant) ?? item.variants[0];
            const initial = String(item.displayName).charAt(0).toUpperCase();
            return (
              <GroupProductCard
                key={`group-${item.groupKey}`}
                group={item}
                initial={initial}
                layoutClass={layoutClass}
                onOpenPicker={() => setPickerGroup(item)}
                onEdit={base?.id != null ? () => onEditProduct(base) : undefined}
              />
            );
          }

          const product = item as any;
          const name = product.name || product.product_name || "Item";
          const initial = String(name).charAt(0).toUpperCase();

          return (
            <ProductCard
              key={product.id}
              product={product}
              name={name}
              initial={initial}
              layoutClass={layoutClass}
              addToCart={addToCart}
              onEdit={product.id != null ? () => onEditProduct(product) : undefined}
              listPrice={listPrices?.[Number(product.id)]}
            />
          );
        })}
      </div>

      <VariantPickerModal
        open={!!pickerGroup}
        displayName={pickerGroup?.displayName ?? ""}
        variants={pickerGroup?.variants ?? []}
        onSelect={(variant) => addToCart(variant)}
        onClose={() => setPickerGroup(null)}
      />
    </>
  );
}

// Collapsed tile for a portion/size group -- picking one always opens
// VariantPickerModal instead of adding straight to the cart, since a bare
// click here doesn't say which size was meant. Never shows a stock
// badge/dim overlay: the group itself isn't a real stock-tracked row (each
// sibling variant tracks its own stock independently), same reasoning as
// RestaurantCafePOS's ProductCatalog.tsx marking its synthetic group tile
// is_non_inventory.
function GroupProductCard({
  group,
  initial,
  layoutClass,
  onOpenPicker,
  onEdit,
}: {
  group: VariantGroup;
  initial: string;
  layoutClass: {
    image: string;
    name: string;
    price: string;
    pad: string;
  };
  onOpenPicker: () => void;
  onEdit?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpenPicker}
      title={`${group.displayName} — choose a size`}
      className="group relative flex w-full cursor-pointer flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-[0_2px_4px_rgba(15,23,42,0.1)] transition-transform transition-colors transition-shadow hover:-translate-y-0.5 hover:border-[#0146AD]/40 hover:shadow-[0_8px_16px_rgba(15,23,42,0.14)] active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0146AD]"
    >
      <span className="absolute left-1.5 top-1.5 z-10 rounded-full bg-[#0146AD] px-1.5 py-0.5 text-[9px] font-bold uppercase leading-none text-white shadow">
        {group.variants.length} Sizes
      </span>

      {onEdit && (
        <span
          role="button"
          tabIndex={0}
          onClick={(event) => {
            event.stopPropagation();
            onEdit();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.stopPropagation();
              event.preventDefault();
              onEdit();
            }
          }}
          title="Edit item"
          aria-label="Edit item"
          className="absolute right-1.5 top-1.5 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/90 text-slate-500 opacity-70 shadow transition hover:text-[#0146AD] hover:opacity-100 active:opacity-100 group-hover:opacity-100 focus-visible:opacity-100"
        >
          <Pencil size={13} />
        </span>
      )}

      <div className={`relative flex ${layoutClass.image} w-full items-center justify-center bg-slate-50 p-2 font-bold text-[#1e7592]`}>
        {initial}
      </div>

      <div className={`flex flex-col gap-1 border-t border-slate-100 ${layoutClass.pad}`}>
        <p className={`${layoutClass.name} line-clamp-2 font-semibold uppercase leading-snug text-[#081b3f]`}>
          {group.displayName}
        </p>
        <p className={`${layoutClass.price} font-extrabold text-[#0146AD]`}>
          Sizes Available
        </p>
      </div>
    </button>
  );
}

function ProductCard({
  product,
  name,
  initial,
  layoutClass,
  addToCart,
  onEdit,
  listPrice,
}: {
  product: any;
  name: string;
  initial: string;
  layoutClass: {
    image: string;
    name: string;
    price: string;
    pad: string;
  };
  addToCart: (product: any) => void | Promise<void>;
  onEdit?: () => void;
  listPrice?: number;
}) {
  const [hasImage, setHasImage] = useState(Boolean(product.image_url));
  const stockStatus = getStockStatus(product);
  const isOut = stockStatus === "out";

  return (
    <button
      type="button"
      onClick={() => addToCart(product)}
      title={isOut ? `${name} — Out of stock` : `Add ${name} to cart`}
      className={`group relative flex w-full cursor-pointer flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-[0_2px_4px_rgba(15,23,42,0.1)] transition-transform transition-colors transition-shadow hover:-translate-y-0.5 hover:border-[#0146AD]/40 hover:shadow-[0_8px_16px_rgba(15,23,42,0.14)] active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0146AD] ${isOut ? "opacity-60" : ""}`}
    >
      {isOut && (
        <span className="pointer-events-none absolute inset-0 z-[5] bg-slate-500/25" />
      )}

      {stockStatus === "unknown" && (
        <span className="absolute left-1.5 top-1.5 z-10 rounded-full bg-slate-400 px-1.5 py-0.5 text-[9px] font-bold uppercase leading-none text-white shadow">
          Stock Unavailable
        </span>
      )}
      {stockStatus === "low" && (
        <span className="absolute left-1.5 top-1.5 z-10 rounded-full bg-amber-500 px-1.5 py-0.5 text-[9px] font-bold uppercase leading-none text-white shadow">
          Low Stock
        </span>
      )}
      {isOut && (
        <span className="absolute left-1.5 top-1.5 z-10 rounded-full bg-slate-600 px-1.5 py-0.5 text-[9px] font-bold uppercase leading-none text-white shadow">
          Out of Stock
        </span>
      )}

      {onEdit && (
        <span
          role="button"
          tabIndex={0}
          onClick={(event) => {
            event.stopPropagation();
            onEdit();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.stopPropagation();
              event.preventDefault();
              onEdit();
            }
          }}
          title="Edit item"
          aria-label="Edit item"
          className="absolute right-1.5 top-1.5 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/90 text-slate-500 opacity-70 shadow transition hover:text-[#0146AD] hover:opacity-100 active:opacity-100 group-hover:opacity-100 focus-visible:opacity-100"
        >
          <Pencil size={13} />
        </span>
      )}

      <div className={`relative flex ${layoutClass.image} w-full items-center justify-center bg-slate-50 p-2 font-bold text-[#1e7592]`}>
        {hasImage ? (
          <ProductTileImage
            src={product.image_url}
            alt={name}
            onError={() => setHasImage(false)}
          />
        ) : (
          initial
        )}
      </div>

      <div className={`flex flex-col gap-1 border-t border-slate-100 ${layoutClass.pad}`}>
        <p className={`${layoutClass.name} line-clamp-2 font-semibold uppercase leading-snug text-[#081b3f]`}>
          {name}
        </p>
        <p className={`${layoutClass.price} font-extrabold text-[#0146AD]`}>
          {currencyCode()} {formatMoney(Number(listPrice ?? product.price ?? 0))}
        </p>
      </div>
    </button>
  );
}
