import { describe, expect, it } from "vitest";
import { calcCartTotalsWithOffers } from "./offerCartPreview";
import type { CartLine } from "../store/posOrderStore";
import type { OfferPreview } from "../services/billing/offerResolutionService";

describe("calcCartTotalsWithOffers", () => {
  const baseCartLine: CartLine = {
    line_key: "line-1",
    product_id: 101,
    product_name: "Veggie Burger",
    qty: 1,
    unit: "Nos",
    rate: 100,
    tax_pct: 5,
    discount_pct: 0,
    sentToKot: false,
  };

  it("applies a percentage offer before KOT send (e.g. 20% discount)", () => {
    const cart: CartLine[] = [{ ...baseCartLine, qty: 2 }];
    const previews: Record<number, OfferPreview> = {
      101: {
        applies: true,
        campaign_id: 1,
        campaign_name: "Summer Sale",
        campaign_item_id: 10,
        normal_rate: 100,
        offer_rate: 80,
        offer_percent: 20,
        discount_type: "PERCENTAGE",
        eligible_qty: 2,
        normal_qty: 0,
        remaining_allowance: 8,
        reason: "ok",
        message: "",
      },
    };

    const res = calcCartTotalsWithOffers(cart, previews);

    expect(res.lineDisplays[0].hasOffer).toBe(true);
    expect(res.lineDisplays[0].originalUnitRate).toBe(100);
    expect(res.lineDisplays[0].expectedUnitRate).toBe(80);
    expect(res.lineDisplays[0].badgeText).toBe("OFFER 20% OFF");
    expect(res.lineDisplays[0].lineOriginalTotal).toBe(210); // 200 + 5% tax
    expect(res.lineDisplays[0].lineEffectiveTotal).toBe(168); // 160 + 5% tax
    expect(res.lineDisplays[0].lineSavings).toBe(42);

    expect(res.totals.sub_total).toBe(160);
    expect(res.totals.tax_amount).toBe(8);
    expect(res.totals.grand_total).toBe(168);
    expect(res.undiscountedTotals.sub_total).toBe(200);
    expect(res.totalOfferSavings).toBe(40);
    expect(res.hasUnconfirmedOffer).toBe(true);
  });

  it("applies a fixed rate / amount offer (e.g. rate set to 75)", () => {
    const cart: CartLine[] = [{ ...baseCartLine, qty: 1 }];
    const previews: Record<number, OfferPreview> = {
      101: {
        applies: true,
        campaign_id: 2,
        campaign_name: "Special Deal",
        campaign_item_id: 20,
        normal_rate: 100,
        offer_rate: 75,
        offer_percent: 25,
        discount_type: "RATE",
        eligible_qty: 1,
        normal_qty: 0,
        remaining_allowance: null,
        reason: "ok",
        message: "",
      },
    };

    const res = calcCartTotalsWithOffers(cart, previews);

    expect(res.lineDisplays[0].hasOffer).toBe(true);
    expect(res.lineDisplays[0].expectedUnitRate).toBe(75);
    expect(res.lineDisplays[0].badgeText).toBe("OFFER");
    expect(res.totals.sub_total).toBe(75);
    expect(res.totals.tax_amount).toBe(3.75);
    expect(res.totals.grand_total).toBe(78.75);
  });

  it("handles no applicable offer correctly", () => {
    const cart: CartLine[] = [{ ...baseCartLine, qty: 2 }];
    const previews: Record<number, OfferPreview> = {
      101: {
        applies: false,
        campaign_id: null,
        campaign_name: null,
        campaign_item_id: null,
        normal_rate: 100,
        offer_rate: null,
        offer_percent: null,
        discount_type: null,
        eligible_qty: 0,
        normal_qty: 2,
        remaining_allowance: null,
        reason: "no_active_offer",
        message: "No active offer campaign applies to this product.",
      },
    };

    const res = calcCartTotalsWithOffers(cart, previews);

    expect(res.lineDisplays[0].hasOffer).toBe(false);
    expect(res.lineDisplays[0].badgeText).toBe("");
    expect(res.lineDisplays[0].lineSavings).toBe(0);
    expect(res.totals.sub_total).toBe(200);
    expect(res.totals.grand_total).toBe(210);
    expect(res.totalOfferSavings).toBe(0);
  });

  it("handles customer-specific eligibility requirement (customer_required)", () => {
    const cart: CartLine[] = [{ ...baseCartLine, qty: 2 }];
    const previews: Record<number, OfferPreview> = {
      101: {
        applies: false,
        campaign_id: 3,
        campaign_name: "VIP Members Only",
        campaign_item_id: 30,
        normal_rate: 100,
        offer_rate: null,
        offer_percent: null,
        discount_type: null,
        eligible_qty: 0,
        normal_qty: 2,
        remaining_allowance: 2,
        reason: "customer_required",
        message: "Identified customer required for this offer.",
      },
    };

    const res = calcCartTotalsWithOffers(cart, previews);

    expect(res.lineDisplays[0].hasOffer).toBe(false);
    expect(res.lineDisplays[0].isCustomerRequired).toBe(true);
    expect(res.lineDisplays[0].badgeText).toBe("OFFER (Add Customer)");
    expect(res.totals.sub_total).toBe(200);
    expect(res.totals.grand_total).toBe(210);
    expect(res.totalOfferSavings).toBe(0);
  });

  it("handles partial quantity allowance when quantity exceeds usage limit", () => {
    // Customer orders 5 units, but offer limit is only 2 units
    const cart: CartLine[] = [{ ...baseCartLine, qty: 5 }];
    const previews: Record<number, OfferPreview> = {
      101: {
        applies: true,
        campaign_id: 4,
        campaign_name: "Daily Cap",
        campaign_item_id: 40,
        normal_rate: 100,
        offer_rate: 80,
        offer_percent: 20,
        discount_type: "PERCENTAGE",
        eligible_qty: 2,
        normal_qty: 3,
        remaining_allowance: 0,
        reason: "partial_limit",
        message: "2 of 5 eligible; 3 at normal price",
      },
    };

    const res = calcCartTotalsWithOffers(cart, previews);

    expect(res.lineDisplays[0].hasOffer).toBe(true);
    expect(res.lineDisplays[0].eligibleQty).toBe(2);
    expect(res.lineDisplays[0].normalQty).toBe(3);
    expect(res.lineDisplays[0].badgeText).toBe("OFFER 2/5");
    // 2 @ 80 = 160, 3 @ 100 = 300 => Subtotal = 460
    expect(res.totals.sub_total).toBe(460);
    expect(res.totals.tax_amount).toBe(23); // 5% of 460
    expect(res.totals.grand_total).toBe(483);
    expect(res.undiscountedTotals.sub_total).toBe(500);
    expect(res.totalOfferSavings).toBe(40);
  });

  it("allocates partial allowance across multiple cart lines of the same product", () => {
    // 2 lines of same product: Line 1 qty 2, Line 2 qty 3. Allowance is 3.
    const cart: CartLine[] = [
      { ...baseCartLine, line_key: "line-1", qty: 2 },
      { ...baseCartLine, line_key: "line-2", qty: 3 },
    ];
    const previews: Record<number, OfferPreview> = {
      101: {
        applies: true,
        campaign_id: 4,
        campaign_name: "Daily Cap",
        campaign_item_id: 40,
        normal_rate: 100,
        offer_rate: 80,
        offer_percent: 20,
        discount_type: "PERCENTAGE",
        eligible_qty: 3,
        normal_qty: 2,
        remaining_allowance: 0,
        reason: "partial_limit",
        message: "3 of 5 eligible",
      },
    };

    const res = calcCartTotalsWithOffers(cart, previews);

    // Line 1 gets 2 eligible, 0 normal
    expect(res.lineDisplays[0].hasOffer).toBe(true);
    expect(res.lineDisplays[0].eligibleQty).toBe(2);
    expect(res.lineDisplays[0].normalQty).toBe(0);

    // Line 2 gets 1 eligible, 2 normal
    expect(res.lineDisplays[1].hasOffer).toBe(true);
    expect(res.lineDisplays[1].eligibleQty).toBe(1);
    expect(res.lineDisplays[1].normalQty).toBe(2);

    // Total subtotal: 3 @ 80 + 2 @ 100 = 240 + 200 = 440
    expect(res.totals.sub_total).toBe(440);
    expect(res.totalOfferSavings).toBe(60);
  });

  it("handles limit exhausted reason (limit_exhausted)", () => {
    const cart: CartLine[] = [{ ...baseCartLine, qty: 1 }];
    const previews: Record<number, OfferPreview> = {
      101: {
        applies: false,
        campaign_id: 5,
        campaign_name: "Exhausted Promo",
        campaign_item_id: 50,
        normal_rate: 100,
        offer_rate: null,
        offer_percent: null,
        discount_type: null,
        eligible_qty: 0,
        normal_qty: 1,
        remaining_allowance: 0,
        reason: "limit_exhausted",
        message: "Offer limit reached for this customer.",
      },
    };

    const res = calcCartTotalsWithOffers(cart, previews);

    expect(res.lineDisplays[0].hasOffer).toBe(false);
    expect(res.lineDisplays[0].isLimitExhausted).toBe(true);
    expect(res.lineDisplays[0].badgeText).toBe("OFFER (Limit Reached)");
    expect(res.totals.sub_total).toBe(100);
    expect(res.totalOfferSavings).toBe(0);
  });

  it("retains normal pricing when preview is loading or stale", () => {
    const cart: CartLine[] = [{ ...baseCartLine, qty: 2 }];
    const previews: Record<number, OfferPreview> = {
      101: {
        applies: true,
        campaign_id: 1,
        campaign_name: "Summer Sale",
        campaign_item_id: 10,
        normal_rate: 100,
        offer_rate: 80,
        offer_percent: 20,
        discount_type: "PERCENTAGE",
        eligible_qty: 2,
        normal_qty: 0,
        remaining_allowance: 8,
        reason: "ok",
        message: "",
      },
    };

    const res = calcCartTotalsWithOffers(cart, previews, { loading: true, isStale: true });

    expect(res.isOfferPending).toBe(true);
    expect(res.lineDisplays[0].hasOffer).toBe(false);
    expect(res.lineDisplays[0].isPending).toBe(true);
    expect(res.totals.sub_total).toBe(200); // normal pricing retained
    expect(res.totalOfferSavings).toBe(0);
  });

  it("retains normal pricing when preview API fails with error", () => {
    const cart: CartLine[] = [{ ...baseCartLine, qty: 2 }];

    const res = calcCartTotalsWithOffers(cart, {}, { error: true });

    expect(res.isOfferError).toBe(true);
    expect(res.lineDisplays[0].hasOffer).toBe(false);
    expect(res.totals.sub_total).toBe(200); // normal pricing retained
    expect(res.totalOfferSavings).toBe(0);
  });

  it("preserves authoritative rates on items already sent to KOT (sentToKot === true)", () => {
    const cart: CartLine[] = [
      {
        ...baseCartLine,
        line_key: "line-sent",
        qty: 1,
        rate: 80, // Authoritative rate saved on KOTItem
        sentToKot: true,
        kot_item_id: 42,
      },
      {
        ...baseCartLine,
        line_key: "line-new",
        qty: 1,
        rate: 100, // Unsent new item
        sentToKot: false,
      },
    ];

    const previews: Record<number, OfferPreview> = {
      101: {
        applies: true,
        campaign_id: 1,
        campaign_name: "Summer Sale",
        campaign_item_id: 10,
        normal_rate: 100,
        offer_rate: 80,
        offer_percent: 20,
        discount_type: "PERCENTAGE",
        eligible_qty: 1,
        normal_qty: 0,
        remaining_allowance: 0,
        reason: "ok",
        message: "",
      },
    };

    const res = calcCartTotalsWithOffers(cart, previews);

    // Sent line is not treated as a pending preview line
    expect(res.lineDisplays[0].hasOffer).toBe(false);
    expect(res.lineDisplays[0].expectedUnitRate).toBe(80);

    // New unsent line gets preview
    expect(res.lineDisplays[1].hasOffer).toBe(true);
    expect(res.lineDisplays[1].expectedUnitRate).toBe(80);

    // Total subtotal: 80 (sent) + 80 (preview) = 160
    expect(res.totals.sub_total).toBe(160);
    expect(res.hasUnconfirmedOffer).toBe(true);
  });

  it("flags hasUnconfirmedOffer as false when all items are backend-confirmed (sentToKot === true)", () => {
    const cart: CartLine[] = [
      {
        ...baseCartLine,
        line_key: "line-sent",
        qty: 1,
        rate: 80,
        sentToKot: true,
        kot_item_id: 42,
      },
    ];

    const res = calcCartTotalsWithOffers(cart, {});
    expect(res.hasUnconfirmedOffer).toBe(false);
  });
});

