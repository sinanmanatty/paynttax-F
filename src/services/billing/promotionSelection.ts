import type { CartPromotionPreview, CartPromotionRewardLine, OfferPreview } from "./offerResolutionService";

export type PromotionLine = {
  product_id?: number | null; qty?: number | null;
  bundle_id?: number | null; bundle_instance_id?: string | null;
};

export function offerPreviewKey(productId: number, bundleId?: number | null, instance?: string | null): string {
  return bundleId ? `${productId}:${bundleId}:${instance || ""}` : String(productId);
}

export function promotionRequestLines(lines: PromotionLine[]) {
  const groups = new Map<string, { product_id: number; qty: number; bundle_id?: number; bundle_instance_id?: string; preview_key: string }>();
  for (const line of lines) {
    const productId = Number(line.product_id || 0);
    const qty = Number(line.qty || 0);
    if (productId <= 0 || qty <= 0) continue;
    const key = offerPreviewKey(productId, line.bundle_id, line.bundle_instance_id);
    const existing = groups.get(key);
    groups.set(key, { product_id: productId, qty: (existing?.qty || 0) + qty,
      bundle_id: line.bundle_id || undefined, bundle_instance_id: line.bundle_instance_id || undefined, preview_key: key });
  }
  return [...groups.values()].sort((a, b) => a.preview_key.localeCompare(b.preview_key));
}

export function setOfferApplied(declined: number[], campaignId: number, apply: boolean): number[] {
  return apply ? declined.filter((id) => id !== campaignId)
    : declined.includes(campaignId) ? declined : [...declined, campaignId];
}

/** Generated previews only: never add these lines to a submitted cart. */
export function selectedPreviewRewardLines(previews: CartPromotionPreview[], declined: number[] = []): CartPromotionRewardLine[] {
  const seen = new Set<string>();
  return previews.filter((offer) => offer.selected && !declined.includes(offer.campaign_id))
    .flatMap((offer) => offer.reward_lines || [])
    .filter((line) => {
      if (!line.preview_only || seen.has(line.preview_key)) return false;
      seen.add(line.preview_key);
      return true;
    });
}

/** Display estimates only. Submission is always priced again by the backend. */
export function previewPrice(rate: number, discountPct: number, preview?: OfferPreview) {
  return preview?.applies
    ? { rate: preview.normal_rate, discount_pct: preview.offer_percent || 0, server_offer_preview: true }
    : { rate, discount_pct: discountPct, server_offer_preview: false };
}
