import { Minus, Pencil, Plus, Trash2 } from "lucide-react";
import type { CartPromotionPreview, OfferPreview } from "../../services/billing/offerResolutionService";
import POSOfferPopover from "./POSOfferPopover";
import { offersForProduct } from "../Billing/productOfferMatches";
import { currencyCode, formatMoney } from "../../utils/currency";

type Props = {
  item: any;
  index: number;
  updateQty: (lineKey: string, type: string) => void;
  onEdit: (item: any) => void;
  offerPreview?: OfferPreview;
  cartPromotionPreviews?: CartPromotionPreview[];
  declinedOfferCampaignIds?: number[];
  onToggleCartPromotion?: (campaignId: number, apply: boolean) => void;
  /** Saved-invoice browse: show the line only, no qty/edit/remove controls. */
  readOnly?: boolean;
};

export default function CartItemCard({ item, index, updateQty, onEdit,
  cartPromotionPreviews = [], declinedOfferCampaignIds = [], onToggleCartPromotion, readOnly = false }: Props) {
  const name = item.name || item.product_name || "Item";
  const relevantOffers = offersForProduct(cartPromotionPreviews, Number(item.id || item.product_id), name, Number(item.qty || 0));
  const qty = Number(item.qty || 0);
  const price = Number(item.price || 0);
  const discountPct = Number(item.discount_pct || 0);
  const lineAmount = price * qty;
  const discountAmount = (lineAmount * discountPct) / 100;
  const netAmount = lineAmount - discountAmount;

  return (
    <div className="rounded-md border border-slate-200 bg-white p-3 text-sm shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-1">
            <p className="min-w-0 truncate font-semibold text-[#081b3f]">
              #{index + 1}. {name}
              {item.batch_no && (
                <span className="ml-1.5 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#0146AD]">
                  Batch: {item.batch_no}
                </span>
              )}
            </p>
            {relevantOffers.length > 0 && (
              <POSOfferPopover
                previews={relevantOffers}
                declinedCampaignIds={declinedOfferCampaignIds}
                onToggle={onToggleCartPromotion || (() => {})}
                disabled={!onToggleCartPromotion}
                className="shrink-0"
              />
            )}
          </div>
          <p className="mt-1 text-xs font-semibold text-[#0146AD]">
            {qty} x {formatMoney(price)}
          </p>
        </div>

        <div className="text-right font-bold text-[#081b3f]">
          {currencyCode()} {formatMoney(netAmount)}
          {discountPct > 0 && (
            <p className="text-xs font-semibold text-slate-500">
              Dis %:{discountPct.toFixed(2)}
            </p>
          )}
        </div>
      </div>

      {readOnly ? (
        <div className="mt-3 text-xs text-slate-500">
          Qty <span className="font-bold text-[#081b3f]">{qty}</span>
        </div>
      ) : (
      <div className="mt-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => updateQty(item.line_key, "dec")}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-red-500 text-white transition hover:bg-red-600 max-[1023px]:h-9 max-[1023px]:w-9"
            aria-label="Decrease quantity"
          >
            <Minus size={15} />
          </button>
          <span className="min-w-6 text-center font-bold text-[#081b3f]">
            {qty}
          </span>
          <button
            type="button"
            onClick={() => updateQty(item.line_key, "inc")}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0146AD] text-white transition hover:bg-[#003f98] max-[1023px]:h-9 max-[1023px]:w-9"
            aria-label="Increase quantity"
          >
            <Plus size={15} />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onEdit(item)}
            className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-50 text-[#0146AD] transition hover:bg-blue-100 max-[1023px]:h-9 max-[1023px]:w-9"
            aria-label="Edit item"
          >
            <Pencil size={16} />
          </button>

          <button
            type="button"
            onClick={() => updateQty(item.line_key, "remove")}
            className="flex h-8 w-8 items-center justify-center rounded-md bg-rose-100 text-rose-600 transition hover:bg-rose-200 max-[1023px]:h-9 max-[1023px]:w-9"
            aria-label="Remove item"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>
      )}
    </div>
  );
}
