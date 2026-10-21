import { describe, expect, it } from "vitest";
import { isComboLine, priceCartLines } from "./promotionSelection";
import { calcPreviewSalesInvoice } from "../../utils/marginPreview";
import type { OfferPreview } from "./offerResolutionService";

const offer: OfferPreview = {
  applies: true, campaign_id: 1, campaign_name: "Burger 20%", campaign_item_id: 1,
  normal_rate: 100, offer_rate: 80, offer_percent: 20, discount_type: "PERCENTAGE",
  eligible_qty: 10, normal_qty: 0, remaining_allowance: 10, reason: "ok", message: "",
};

describe("combo pricing never takes an individual product offer", () => {
  it("identifies combo parents and components", () => {
    expect(isComboLine({ isComboParent: true })).toBe(true);
    expect(isComboLine({ isComboComponent: true })).toBe(true);
    expect(isComboLine({ bundle_id: 4 })).toBe(true);
    expect(isComboLine({ bundle_id: null })).toBe(false);
  });

  it("applies the product offer to the standalone line only", () => {
    const cart = [
      { line_key: "a", product_id: 101, qty: 1, rate: 100, discount_pct: 0, tax_pct: 0 },
      { line_key: "b", product_id: 101, qty: 1, rate: 60, discount_pct: 0, tax_pct: 0, bundle_id: 9, isComboComponent: true },
      { line_key: "c", product_id: 101, qty: 1, rate: 150, discount_pct: 0, tax_pct: 0, bundle_id: 9, isComboParent: true },
    ];
    const priced = priceCartLines(cart, { "101": offer });
    expect(priced[0].discount_pct).toBe(20);
    expect(priced[1]).toBe(cart[1]);
    expect(priced[2]).toBe(cart[2]);
    // Total: 80 (standalone at offer) + 60 + 150 (combo prices untouched)
    const total = calcPreviewSalesInvoice(priced, "exclusive", 0).totals.grand_total;
    expect(total).toBeCloseTo(290, 2);
  });

  it("keeps sent lines at their frozen server price", () => {
    const cart = [{ line_key: "s", product_id: 101, qty: 1, rate: 100, discount_pct: 0, sentToKot: true }];
    expect(priceCartLines(cart, { "101": offer })[0]).toBe(cart[0]);
  });
});
