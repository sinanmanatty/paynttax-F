import api from "../../api/api";
import type { PromotionLine } from "./promotionSelection";

// Display-only offer resolution for POS carts -- wraps the backend's
// existing GET /offers/resolve and POST /offers/resolve/batch (gated by
// the same "POS" permission every other POS endpoint uses, not "OFFER" --
// route_handler/creations/offerRouteHandler.py::resolve_offer_handler /
// resolve_offer_batch_handler). These calls are NEVER the source of truth
// for what a sale is actually charged: create_invoice/create_kot always
// re-resolve every line themselves via
// services/billing/offerResolutionService.py::apply_offer_pricing_to_items,
// ignoring whatever the client sends. This service exists purely so the
// POS screen can show the cashier the same price/eligibility/cap the
// server will apply, before the sale is submitted.

export type OfferPreview = {
  applies: boolean;
  campaign_id: number | null;
  campaign_name: string | null;
  campaign_item_id: number | null;
  normal_rate: number;
  offer_rate: number | null;
  offer_percent: number | null;
  discount_type: "PERCENTAGE" | "RATE" | null;
  eligible_qty: number;
  normal_qty: number;
  remaining_allowance: number | null;
  reason: string;
  message: string;
  /** The lines this row will be saved as, with the exact percentage of each (empty when no offer applies). */
  segments?: { qty: number; rate: number; discount_pct: number; is_free: boolean; offer_priced?: boolean;
    /** The offers on this part, as the server saves them with the line (an offline bill sends them back). */
    campaigns?: Record<string, unknown>[] }[];
  /** The combo price of a row whose combo the cashier removed: a row that still holds it shows normal_rate. */
  removed_combo_rate?: number | null;
  /** An offer on this product is on: the sale uses normal_rate, a typed price stays only after the offer is removed. */
  price_fixed?: boolean;
};

export const resolveOffer = (productId: number, qty: number, customerId?: number | null) =>
  api.get("/offers/resolve", {
    params: { product_id: productId, qty, customer_id: customerId ?? undefined },
  });

export const resolveOffersBatch = (
  lines: PromotionLine[],
  customerId?: number | null,
  declinedCampaignIds: number[] = [],
  selectedBundleIds: number[] = [],
  taxMode = "exclusive",
) => api.post("/offers/resolve/batch", {
  lines, customer_id: customerId ?? undefined, declined_offer_campaign_ids: declinedCampaignIds,
  selected_bundle_ids: selectedBundleIds, tax_mode: taxMode,
});

export type CartPromotionRewardLine = {
  preview_key: string;
  preview_only: true;
  campaign_id: number;
  promotion_type: "BUY_X_GET_Y";
  product_id: number;
  name: string;
  product_code: string;
  unit_id: number | null;
  unit: string;
  qty: number;
  rate: number;
  normal_rate: number;
  original_amount: number;
  promotion_discount_amount: number;
  final_amount: number;
  discount_pct: number;
  tax_id: number | null;
  tax_pct: number;
  components: { component_rate: number; component_name?: string; tax_component_id?: number }[];
  is_reward: true;
  is_free: boolean;
  promotion_snapshot: Record<string, unknown>;
};

export type CartPromotionPreview = {
  campaign_id: number;
  campaign_name: string;
  promotion_type: "PRICE_DISCOUNT" | "BUY_X_GET_Y" | "BILL_VALUE_DISCOUNT" | "COMBO";
  discount_type?: "PERCENTAGE" | "RATE" | null;
  discount_value?: number | null;
  message?: string;
  product_names?: string[];
  qualification?: { product_id: number; product_name: string; current_quantity: number; required_quantity: number; qualified: boolean }[];
  reward_lines?: CartPromotionRewardLine[];
  component_lines?: { preview_key: string; preview_only: true; campaign_id: number; promotion_type: "COMBO";
    bundle_id: number; bundle_instance_id: string | null; product_id: number; name: string;
    product_code: string; unit_id: number | null; qty: number; normal_rate: number;
    allocated_rate: number; allocated_amount: number; is_free: boolean }[];
  eligible: boolean;
  selected: boolean;
  blocked: boolean;
  eligible_groups: number;
  limit_reached: boolean;
  current_quantity?: number;
  required_quantity?: number;
  remaining_quantity?: number;
  buy_products?: string[];
  reward_product?: string | null;
  reward_product_id?: number | null;
  reward_quantity?: number;
  reward_discount_percent?: number;
  current_value?: number;
  required_value?: number;
  remaining_value?: number;
  normal_value: number;
  discount_amount: number;
  final_value: number;
};

export const previewCartPromotions = (
  lines: PromotionLine[],
  customerId?: number | null,
  taxMode = "exclusive",
  declinedCampaignIds: number[] = [],
  selectedBundleIds: number[] = [],
) => api.post("/offers/cart-preview", {
  lines,
  customer_id: customerId ?? undefined,
  tax_mode: taxMode,
  declined_offer_campaign_ids: declinedCampaignIds,
  selected_bundle_ids: selectedBundleIds,
});
