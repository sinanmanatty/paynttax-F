import type { CartPromotionPreview, CartPromotionRewardLine, OfferPreview } from "./offerResolutionService";

export type PromotionLine = {
  product_id?: number | null; qty?: number | null;
  bundle_id?: number | null; bundle_instance_id?: string | null;
  sales_unit_id?: number | null;
};

/** One preview per product and sales unit: a Packet line and a Box line of one product have different prices. */
export function offerPreviewKey(productId: number, bundleId?: number | null, instance?: string | null, unitId?: number | null): string {
  return bundleId ? `${productId}:${bundleId}:${instance || ""}` : unitId ? `${productId}@${unitId}` : String(productId);
}

export function promotionRequestLines(lines: PromotionLine[]) {
  const groups = new Map<string, { product_id: number; qty: number; bundle_id?: number; bundle_instance_id?: string; sales_unit_id?: number; preview_key: string }>();
  for (const line of lines) {
    const productId = Number(line.product_id || 0);
    const qty = Number(line.qty || 0);
    if (productId <= 0 || qty <= 0) continue;
    const key = offerPreviewKey(productId, line.bundle_id, line.bundle_instance_id, line.sales_unit_id);
    const existing = groups.get(key);
    groups.set(key, { product_id: productId, qty: (existing?.qty || 0) + qty,
      bundle_id: line.bundle_id || undefined, bundle_instance_id: line.bundle_instance_id || undefined,
      sales_unit_id: existing?.sales_unit_id ?? (line.sales_unit_id ? Number(line.sales_unit_id) : undefined), preview_key: key });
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

/** The price a row starts from. While an offer on the product is on, the normal price (a typed price stays only
 * once the cashier removes the offer). When its combo was removed, the combo's price goes back to the normal price;
 * a price typed after that stays. The server decides the same way when the bill is saved. */
export function enteredRate(rate: number,
  preview?: { normal_rate?: number; removed_combo_rate?: number | null; price_fixed?: boolean }): number {
  if (preview?.price_fixed && preview.normal_rate != null) return Number(preview.normal_rate);
  const comboRate = preview?.removed_combo_rate;
  return comboRate != null && Math.abs(rate - comboRate) <= 0.0001 ? Number(preview?.normal_rate ?? rate) : rate;
}

/** Display estimates only. Submission is always priced again by the backend. */
export function previewPrice(rate: number, discountPct: number, preview?: OfferPreview) {
  return preview?.applies
    ? { rate: preview.normal_rate, discount_pct: preview.offer_percent || 0, server_offer_preview: true }
    : { rate: enteredRate(rate, preview), discount_pct: discountPct, server_offer_preview: false };
}

/** Combo parent/component lines: priced by the configured combo selling price,
 * never by an individual product offer (no double discount). */
export function isComboLine(line: { bundle_id?: number | null; isComboParent?: boolean; isComboComponent?: boolean }): boolean {
  return Boolean(line.isComboParent || line.isComboComponent || line.bundle_id != null);
}

type PriceableLine = {
  product_id?: number | null; rate?: number | null; discount_pct?: number | null; sentToKot?: boolean;
  bundle_id?: number | null; isComboParent?: boolean; isComboComponent?: boolean;
};
/** Display pricing for unsent standalone lines only. Sent lines keep their
 * frozen server price; combo lines keep the combo price. */
export function priceCartLines<T extends PriceableLine>(cart: T[], previews: Record<string, OfferPreview>): T[] {
  return cart.map((line) => line.sentToKot || isComboLine(line) ? line : { ...line,
    ...previewPrice(Number(line.rate || 0), Number(line.discount_pct || 0), previews[String(line.product_id)]) });
}
