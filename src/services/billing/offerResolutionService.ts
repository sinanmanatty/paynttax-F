import api from "../../api/api";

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
};

export const resolveOffer = (productId: number, qty: number, customerId?: number | null) =>
  api.get("/offers/resolve", {
    params: { product_id: productId, qty, customer_id: customerId ?? undefined },
  });

export const resolveOffersBatch = (
  lines: { product_id: number; qty: number }[],
  customerId?: number | null,
) => api.post("/offers/resolve/batch", { lines, customer_id: customerId ?? undefined });
