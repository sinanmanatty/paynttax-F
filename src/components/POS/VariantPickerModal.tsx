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

// Size picker for the Distinct-SKU portion model (Quarter/Half/Full,
// 2026-09-03) -- shown when a collapsed POS/KOT tile (grouped by
// Product.variant_group_key) is tapped. Picking a row just hands back that
// exact Product row; the caller adds it to the cart/KOT exactly like any
// normal single product, no special-casing downstream.
export default function VariantPickerModal({ open, displayName, variants, onSelect, onClose }: Props) {
  return (
    <CommonModal open={open} onClose={onClose} title={displayName} width="max-w-sm">
      <div className="space-y-2">
        {variants.map((v) => (
          <button
            key={v.id}
            type="button"
            onClick={() => {
              onSelect(v);
              onClose();
            }}
            className="flex w-full items-center justify-between rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-[#081b3f] hover:border-[#0146AD] hover:bg-[#eaf1fc]"
          >
            <span>{v.variant_label || v.name || v.product_name || "Item"}</span>
            <span className="text-emerald-600">₹{priceOf(v).toFixed(2)}</span>
          </button>
        ))}
      </div>
    </CommonModal>
  );
}
