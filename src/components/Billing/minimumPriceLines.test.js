import { describe, expect, it } from "vitest";

import { buildMinimumCheckLines, expandOfferSegments, posPaymentApprovalItems, restaurantApprovalItems } from "./minimumPriceLines";

describe("lines sent for the minimum price check", () => {
  it("checks a combo's component lines, as posting does", () => {
    const { lines } = buildMinimumCheckLines(posPaymentApprovalItems([
      { id: 1, qty: 1, price: 6, bundle_id: 9 },
      { id: 2, qty: 1, price: 6, bundle_id: 9 },
    ]));
    expect(lines.map((line) => line.product_id)).toEqual([1, 2]);
  });

  it("leaves out a Buy X Get Y free item, which needs no approval", () => {
    const paid = { id: 1, product_id: 1, qty: 2, price: 10, rate: 10 };
    const free = { id: 1, product_id: 1, qty: 1, price: 10, rate: 10, discount_pct: 100, is_reward: true, is_free: true };
    expect(buildMinimumCheckLines(posPaymentApprovalItems([paid, free])).lines).toHaveLength(1);
    expect(buildMinimumCheckLines([paid, { ...free, is_free: undefined, offer_reward: true }]).lines).toHaveLength(1);
  });

  it("still checks a reward that is only discounted", () => {
    const half = { product_id: 1, qty: 1, rate: 10, discount_pct: 50, offer_reward: true };
    expect(buildMinimumCheckLines([half]).lines).toHaveLength(1);
  });

  it("checks a restaurant combo's billed components but not its parent row", () => {
    const { lines } = buildMinimumCheckLines(restaurantApprovalItems([
      { kot_item_id: 1, product_id: 3, qty: 1, rate: 40, isComboComponent: true, bundle_id: 9 },
      { isComboParent: true, bundle_id: 9, qty: 1, rate: 70 },
    ]));
    expect(lines.map((line) => line.product_id)).toEqual([3]);
  });
});

describe("one row saved as several lines", () => {
  const split = [{ qty: 2, rate: 10, discount_pct: 50, is_free: false }, { qty: 3, rate: 10, discount_pct: 0, is_free: false }];

  it("checks each part of an offer limited to some pieces, as posting saves them", () => {
    const { lines } = buildMinimumCheckLines(posPaymentApprovalItems([{ id: 1, qty: 5, price: 10, offer_segments: split }]));
    expect(lines.map((line) => [line.qty, line.discount_pct])).toEqual([["2", "50"], ["3", undefined]]);
  });

  it("shares one split between two rows of the same product, in order", () => {
    const rows = expandOfferSegments([{ product_id: 1, qty: 1, offer_segments: split }, { product_id: 1, qty: 4, offer_segments: split }]);
    expect(rows.map((row) => [row.qty, row.discount_pct])).toEqual([[1, 50], [1, 50], [3, 0]]);
  });

  it("keeps the row as it is when the split does not cover it, and skips a free part", () => {
    expect(expandOfferSegments([{ product_id: 1, qty: 9, rate: 10, offer_segments: split }])[0].qty).toBe(9);
    const { lines } = buildMinimumCheckLines(posPaymentApprovalItems([{ id: 1, qty: 4, price: 10,
      offer_segments: [{ qty: 3, rate: 10, discount_pct: 0, is_free: false }, { qty: 1, rate: 10, discount_pct: 100, is_free: true }] }]));
    expect(lines.map((line) => line.qty)).toEqual(["3"]);
  });

  it("tells the server which parts an offer or a combo priced, so the minimum does not hold them", () => {
    const offered = [{ qty: 2, rate: 10, discount_pct: 50, is_free: false, offer_priced: true },
                     { qty: 3, rate: 10, discount_pct: 0, is_free: false, offer_priced: false }];
    const { lines } = buildMinimumCheckLines(posPaymentApprovalItems([{ id: 1, qty: 5, price: 10, offer_segments: offered }]), 1);
    expect(lines.map((line) => [line.qty, line.offer_priced, Boolean(line.header_discount_amt)]))
      .toEqual([["2", true, true], ["3", undefined, true]]);
  });
});
