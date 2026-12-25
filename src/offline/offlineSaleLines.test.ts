// @vitest-environment node
import { describe, expect, it } from "vitest";
import { offlineSaleLines } from "./offlineSaleLines";

const offer = { campaign_id: 5, campaign_name: "TEST Xmas 20", promotion_type: "PRICE_DISCOUNT" };

describe("offlineSaleLines", () => {
  it("bills a row an offer splits as its parts, each with its offers", () => {
    const segments = [{ qty: 2, rate: 10, discount_pct: 20, campaigns: [offer] }, { qty: 3, rate: 10, discount_pct: 0 }];
    const lines = offlineSaleLines([{ id: 1, qty: 5, rate: 10, price: 10, discount_pct: 8, offer_segments: segments }]);
    expect(lines).toEqual([
      { id: 1, qty: 2, rate: 10, price: 10, discount_pct: 20, promotion_snapshot: { promotions: [offer] } },
      { id: 1, qty: 3, rate: 10, price: 10, discount_pct: 0, promotion_snapshot: undefined },
    ]);
  });

  it("shares one row's parts between the cart rows it was worked out for", () => {
    const segments = [{ qty: 2, rate: 10, discount_pct: 20, campaigns: [offer] }, { qty: 1, rate: 10, discount_pct: 0 }];
    const lines = offlineSaleLines([
      { id: 1, qty: 2, rate: 10, offer_segments: segments },
      { id: 1, qty: 1, rate: 10, offer_segments: segments },
    ]);
    expect(lines.map((l) => [l.qty, l.discount_pct])).toEqual([[2, 20], [1, 0]]);
  });

  it("bills a row as shown when its offer parts are behind the cart", () => {
    const row = { id: 1, qty: 4, rate: 10, discount_pct: 20, offer_segments: [{ qty: 3, rate: 10, discount_pct: 20 }] };
    expect(offlineSaleLines([row])).toEqual([{ id: 1, qty: 4, rate: 10, discount_pct: 20 }]);
  });

  it("keeps a free item with its offer, a combo's lines with their combo, and frees a removed combo's lines", () => {
    const reward = { id: 3, qty: 1, rate: 5, discount_pct: 100, is_reward: true, preview_only: true,
      promotion_snapshot: { promotions: [{ campaign_id: 7, promotion_type: "BUY_X_GET_Y" }] } };
    const kept = { id: 1, qty: 1, rate: 9, bundle_id: 4, bundle_instance_id: "a", bundle_name: "Combo", bundle_price: 45 };
    const removed = { id: 2, qty: 1, rate: 40, bundle_id: 6, bundle_instance_id: "b", bundle_name: "Other", bundle_price: 50 };
    const lines = offlineSaleLines([kept, removed, reward], [-6]);
    expect(lines[0]).toEqual(kept);
    expect(lines[1]).toEqual({ id: 2, qty: 1, rate: 40 });
    expect(lines[2]).toEqual(reward);
  });
});
