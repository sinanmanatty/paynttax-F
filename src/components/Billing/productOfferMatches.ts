import type { CartPromotionPreview } from "../../services/billing/offerResolutionService";

/** Use only relationships present in the server's cart-preview catalogue. */
export function offersForProduct(
  previews: CartPromotionPreview[], productId: number, productName: string, quantity = 1,
): CartPromotionPreview[] {
  if (!productId) return [];
  return previews.filter((offer) => {
    if (offer.promotion_type === "BILL_VALUE_DISCOUNT") return quantity > 0; // Cart-wide offer: every paid item contributes.
    if (offer.qualification?.some((item) => item.product_id === productId)) return true;
    if (offer.promotion_type === "BUY_X_GET_Y" && offer.reward_product_id === productId) return true;
    return offer.promotion_type === "PRICE_DISCOUNT" &&
      Boolean(productName && offer.product_names?.includes(productName));
  });
}
