import type { CartPromotionPreview } from "../../services/billing/offerResolutionService";
import POSOfferPopover from "../POS/POSOfferPopover";

export default function ProductOfferIndicator({ productName, offers, declinedCampaignIds, onToggle, currency }: {
  productName: string;
  offers: CartPromotionPreview[];
  declinedCampaignIds: number[];
  onToggle?: (campaignId: number, apply: boolean) => void;
  currency?: string;
}) {
  return (
    <POSOfferPopover
      previews={offers}
      declinedCampaignIds={declinedCampaignIds}
      onToggle={onToggle ?? (() => {})}
      disabled={!onToggle}
      currency={currency}
      iconOnly
      triggerAriaLabel={`Offers for ${productName}`}
    />
  );
}
