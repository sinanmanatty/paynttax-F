import { describe, expect, it } from "vitest";
import { enteredRate, isComboLine, previewPrice, priceCartLines } from "./promotionSelection";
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

describe("a combo removed at the counter", () => {
  const removed: OfferPreview = { ...offer, applies: false, normal_rate: 10, offer_rate: 10, offer_percent: 0, removed_combo_rate: 8.4 };

  it("goes back from the combo price to the normal price", () => {
    expect(enteredRate(8.4, removed)).toBe(10);
    expect(previewPrice(8.4, 0, removed).rate).toBe(10);
  });

  it("keeps a price typed after the combo was removed, and its discount", () => {
    expect(previewPrice(7, 0, removed).rate).toBe(7);
    expect(previewPrice(8.4, 30, removed)).toEqual({ rate: 10, discount_pct: 30, server_offer_preview: false });
  });

  it("uses the normal price while an offer on the product is on", () => {
    expect(enteredRate(7, { normal_rate: 10, price_fixed: true })).toBe(10);
    expect(enteredRate(7, { normal_rate: 10, price_fixed: false })).toBe(7);
  });

  it("changes nothing for a row that had no combo", () => {
    expect(enteredRate(8.4, { ...removed, removed_combo_rate: null })).toBe(8.4);
    expect(enteredRate(8.4)).toBe(8.4);
  });
});
