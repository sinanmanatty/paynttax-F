// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import CartPanel from "./CartPanel";
import type { CartLine, OrderType } from "../../../store/posOrderStore";
import type { OfferPreview } from "../../../services/billing/offerResolutionService";

afterEach(cleanup);

const orderTypes: OrderType[] = [
  { id: 1, name: "Dine In", order_mode: "Dine In" },
  { id: 2, name: "Takeaway", order_mode: "Takeaway" },
];

const baseProps = {
  orderTypes,
  activeOrderType: orderTypes[0],
  onOrderTypeChange: () => {},
  onUpdateQty: () => {},
  onRemoveLine: () => {},
  onDiscountClick: () => {},
  splitMode: false,
  onToggleSplit: () => {},
  customerName: "Walk-in Customer",
  onCustomerClick: () => {},
  itemStatusById: {},
};

const line = (over: Partial<CartLine> = {}): CartLine => ({
  line_key: "item-1",
  product_id: 101,
  product_name: "Cold Coffee",
  qty: 2,
  unit: "Nos",
  rate: 100,
  tax_pct: 0,
  discount_pct: 0,
  sentToKot: false,
  ...over,
});

const preview = (over: Partial<OfferPreview> = {}): OfferPreview => ({
  applies: true,
  campaign_id: 1,
  campaign_name: "Summer Blast",
  campaign_item_id: 10,
  normal_rate: 100,
  offer_rate: 80,
  offer_percent: 20,
  discount_type: "PERCENTAGE",
  eligible_qty: 2,
  normal_qty: 0,
  remaining_allowance: 10,
  reason: "ok",
  message: "",
  ...over,
});

describe("CartPanel offer previews (upstream priced-cart architecture)", () => {
  it("shows the OFFER badge and totals from the already-priced cart without applying the offer twice", () => {
    // RestaurantCafePOS passes the PRICED cart (offer rate already applied).
    const priced = [line({ rate: 80 })];
    render(
      <CartPanel
        {...baseProps}
        cart={priced}
        pricingCart={priced}
        discountAmount={0}
        offerPreviews={{ 101: preview() }}
      />,
    );
    expect(screen.getByText("OFFER")).toBeDefined();
    // line total, subtotal and grand total are all 2 x 80 = 160, never 128 (80 discounted again)
    expect(screen.getAllByText("₹160.00").length).toBeGreaterThanOrEqual(3);
    expect(screen.queryByText("₹128.00")).toBeNull();
    expect(screen.queryByText("Offer Savings")).toBeNull();
  });

  it("applies the manual invoice discount once on top of offer pricing", () => {
    const priced = [line({ rate: 80 })];
    render(
      <CartPanel
        {...baseProps}
        cart={priced}
        pricingCart={priced}
        discountAmount={10}
        offerPreviews={{ 101: preview() }}
      />,
    );
    expect(screen.getByText("₹10.00")).toBeDefined(); // discount row
    expect(screen.getAllByText("₹150.00").length).toBeGreaterThan(0); // 160 - 10
  });

  it("shows no OFFER badge and normal totals when no offer applies", () => {
    const cart = [line()];
    render(
      <CartPanel
        {...baseProps}
        cart={cart}
        pricingCart={cart}
        discountAmount={0}
        offerPreviews={{ 101: preview({ applies: false, offer_rate: null, reason: "customer_required" }) }}
      />,
    );
    expect(screen.queryByText("OFFER")).toBeNull();
    expect(screen.getAllByText("₹200.00").length).toBeGreaterThanOrEqual(3);
  });

  it("never shows a product offer badge on combo component lines", () => {
    const cart = [
      line({ line_key: "c1", bundle_id: 5, bundle_instance_id: "inst-1", bundle_name: "Meal", isComboComponent: true, sentToKot: true, rate: 50 }),
    ];
    render(
      <CartPanel
        {...baseProps}
        cart={cart}
        pricingCart={cart}
        discountAmount={0}
        offerPreviews={{ 101: preview() }}
      />,
    );
    expect(screen.queryByText("OFFER")).toBeNull();
  });
});
