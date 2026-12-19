import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { CartPromotionPreview } from "../../services/billing/offerResolutionService";
import { formatMoney } from "../../utils/currency";

type OfferDisplayProps = { offer: CartPromotionPreview; currency?: string };
type OfferDetailsProps = OfferDisplayProps & {
  declinedCampaignIds: number[];
  onToggle: (campaignId: number, apply: boolean) => void;
  disabled?: boolean;
  showCheckbox?: boolean;
};

const money = (value: number, currency?: string) =>
  `${currency ? `${currency} ` : ""}${formatMoney(value, currency)}`;

export function OfferTitle({ offer }: OfferDisplayProps) {
  if (offer.promotion_type === "BUY_X_GET_Y") {
    const reward = Number(offer.reward_discount_percent || 0) === 100
      ? "FREE" : `${Number(offer.reward_discount_percent || 0).toFixed(1)}% off`;
    return <>Buy {offer.required_quantity} {offer.buy_products?.join(" + ") || "selected products"}, get {offer.reward_product || "reward product"} {reward}</>;
  }
  return <>{offer.campaign_name}</>;
}

export function OfferBenefit({ offer, currency }: OfferDisplayProps) {
  if (offer.promotion_type === "BUY_X_GET_Y") {
    const rate = Number(offer.reward_discount_percent || 0);
    return <>{rate === 100 ? "FREE" : rate > 0 ? `${rate.toFixed(1)}% OFF` : "Reward"}</>;
  }
  const advertised = Number(offer.discount_value || 0);
  if (offer.discount_type === "PERCENTAGE" && advertised > 0) {
    return <>{advertised}% OFF</>;
  }
  if (offer.discount_amount > 0) {
    return <>{money(offer.discount_amount, currency)} OFF</>;
  }
  if (offer.promotion_type === "BILL_VALUE_DISCOUNT" && offer.discount_type === "RATE" && advertised > 0) {
    return <>{money(advertised, currency)} OFF</>;
  }
  if (offer.promotion_type === "COMBO") {
    const saving = Math.max(0, offer.normal_value - offer.final_value);
    return <>{saving > 0 ? `${money(saving, currency)} OFF` : "Combo"}</>;
  }
  return <>Offer</>;
}

export function OfferDetails({ offer, declinedCampaignIds, onToggle, currency, disabled = false, showCheckbox = true }: OfferDetailsProps) {
  const applied = offer.selected && !declinedCampaignIds.includes(offer.campaign_id);
  const isBuy = offer.promotion_type === "BUY_X_GET_Y";
  const isBill = offer.promotion_type === "BILL_VALUE_DISCOUNT";
  return (
    <div className="min-w-0 space-y-1 text-sm text-[#1b2b52]">
      {isBuy ? <p className="font-medium break-words">{offer.campaign_name}</p> : null}
      {offer.promotion_type === "PRICE_DISCOUNT" && offer.product_names?.length
        ? <p>Product Discount: {offer.product_names.join(", ")}</p> : null}
      {offer.promotion_type === "COMBO" ? <p>Combo</p> : null}
      {isBuy ? (
        <>
          <p>Current Qty: {offer.current_quantity} · Required Qty: {offer.required_quantity} · Remaining Qty: {offer.remaining_quantity}</p>
          {offer.eligible && <p>Eligible Groups: {offer.eligible_groups} · Reward: {offer.reward_product} × {offer.reward_quantity}</p>}
        </>
      ) : isBill ? <p>Current Value: {money(Number(offer.current_value || 0), currency)} · Required: {money(Number(offer.required_value || 0), currency)} · Remaining: {money(Number(offer.remaining_value || 0), currency)}</p> : null}
      {offer.qualification?.map((item) => (
        <p key={item.product_id}>{item.product_name}: {item.current_quantity}/{item.required_quantity} {item.qualified ? "✓" : "✗"}</p>
      ))}
      {!offer.eligible && offer.qualification?.some((item) => !item.qualified)
        && <p>Need: {offer.qualification.filter((item) => !item.qualified).map((item) => item.product_name).join(" + ")}</p>}
      <p>{offer.eligible ? "Eligible" : "Not Eligible"}</p>
      {showCheckbox && <label className="flex items-center gap-2">
        <input type="checkbox" checked={applied} disabled={disabled || !offer.eligible}
          onChange={(event) => onToggle(offer.campaign_id, event.target.checked)} />
        Apply Offer
      </label>}
      {offer.limit_reached && <p className="text-amber-700">Offer limit reached for this customer.</p>}
      {offer.message && <p>{offer.message}</p>}
      {applied && (
        <p className="flex flex-wrap gap-x-3">
          <span>Normal Value: {money(offer.normal_value, currency)}</span>
          <span>Discount: {money(offer.discount_amount, currency)}</span>
          <span>Final Value: {money(offer.final_value, currency)}</span>
        </p>
      )}
      {!offer.eligible && !offer.limit_reached && <p>Offer available when requirement is reached.</p>}
      {applied && offer.reward_lines?.map((line, index) => <p key={index}>Reward: {line.name} × {line.qty}</p>)}
      {offer.eligible && declinedCampaignIds.includes(offer.campaign_id) && <p>Offer declined.</p>}
    </div>
  );
}

type Props = {
  previews: CartPromotionPreview[];
  declinedCampaignIds: number[];
  onToggle: (campaignId: number, apply: boolean) => void;
  currency?: string;
  disabled?: boolean;
};

export default function CartPromotionPanel({ previews, declinedCampaignIds, onToggle, currency, disabled = false }: Props) {
  const [expandedId, setExpandedId] = useState<number | null>(null);
  if (!previews.length) return null;
  return (
    <section className="max-h-[45vh] min-w-0 overflow-y-auto rounded-xl border border-blue-200 bg-blue-50 p-2 text-sm text-[#1b2b52]">
      <h3 className="px-1 py-1 font-semibold">Offers</h3>
      {previews.map((offer) => {
        const expanded = expandedId === offer.campaign_id;
        const applied = offer.selected && !declinedCampaignIds.includes(offer.campaign_id);
        return (
          <div key={offer.campaign_id} className="flex min-w-0 items-center border-t border-blue-100">
            <input
              type="checkbox"
              aria-label={`Apply ${offer.campaign_name}`}
              title={offer.eligible ? "Apply Offer" : "Not eligible"}
              checked={applied}
              disabled={disabled || !offer.eligible}
              onChange={(event) => onToggle(offer.campaign_id, event.target.checked)}
              className="ml-1.5 h-4 w-4 shrink-0 accent-[#0146AD]"
            />
            <div className="min-w-0 flex-1">
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={`offer-details-${offer.campaign_id}`}
              onClick={() => setExpandedId(expanded ? null : offer.campaign_id)}
              className="flex min-h-10 w-full min-w-0 items-center gap-2 rounded px-1.5 py-1.5 text-left hover:bg-blue-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0146AD]"
            >
              <span className="min-w-0 flex-1 truncate font-medium" title={offer.campaign_name}>
                <OfferTitle offer={offer} />
              </span>
              <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-[#0146AD]">
                <OfferBenefit offer={offer} currency={currency} />
              </span>
              <ChevronDown size={16} className={`shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
            {expanded && (
              <div id={`offer-details-${offer.campaign_id}`} className="border-t border-blue-100 px-2 pb-2 pt-1.5">
                <OfferDetails offer={offer} declinedCampaignIds={declinedCampaignIds}
                  onToggle={onToggle} currency={currency} disabled={disabled} showCheckbox={false} />
              </div>
            )}
            </div>
          </div>
        );
      })}
    </section>
  );
}
