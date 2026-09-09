import CommonModal from "./CommonModal";

type Props = {
  open: boolean;
  displayName: string;
  variants: any[];
  onSelect: (product: any) => void;
  onClose: () => void;
};

const priceOf = (p: any): number =>
  Number(p.price ?? p.selling_price_exc_tax ?? p.rate ?? 0) || 0;

// Same is_inventory_tracked fallback formula duplicated across
// ProductCatalog.tsx/pos.tsx/WaiterOrderScreen.tsx -- no shared util for it
// in this codebase yet. Per-row check (2026-09-08 fix) -- previously every
// size was fully clickable here regardless of stock, even after the parent
// tile correctly dimmed a fully-out group.
const isVariantOutOfStock = (p: any): boolean => {
  const tracked =
    p.is_inventory_tracked ??
    (!p.is_non_inventory && String(p.item_type || "product").toLowerCase() !== "service");
  return tracked && (Number(p.stock) || 0) <= 0;
};

// Size picker for the Distinct-SKU portion model (Quarter/Half/Full,
// 2026-09-03) -- shown when a collapsed POS/KOT tile (grouped by
// Product.variant_group_key) is tapped. Picking a row just hands back that
// exact Product row; the caller adds it to the cart/KOT exactly like any
// normal single product, no special-casing downstream.
export default function VariantPickerModal({ open, displayName, variants, onSelect, onClose }: Props) {
  return (
    <CommonModal open={open} onClose={onClose} title={displayName} width="max-w-sm">
      <div className="space-y-2">
        {variants.map((v) => {
          const outOfStock = isVariantOutOfStock(v);
          return (
            <button
              key={v.id}
              type="button"
              disabled={outOfStock}
              onClick={() => {
                if (outOfStock) return;
                onSelect(v);
                onClose();
              }}
              title={outOfStock ? "Out of stock" : undefined}
              className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-sm font-semibold ${
                outOfStock
                  ? "cursor-not-allowed border-slate-200 text-slate-400 opacity-60"
                  : "border-slate-300 text-[#081b3f] hover:border-[#0146AD] hover:bg-[#eaf1fc]"
              }`}
            >
              <span>{v.variant_label || v.name || v.product_name || "Item"}</span>
              {outOfStock ? (
                <span className="text-xs font-semibold text-red-500">Out of stock</span>
              ) : (
                <span className="text-emerald-600">₹{priceOf(v).toFixed(2)}</span>
              )}
            </button>
          );
        })}
      </div>
    </CommonModal>
  );
}
