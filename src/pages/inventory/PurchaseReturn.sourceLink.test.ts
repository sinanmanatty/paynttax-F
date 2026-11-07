// ACC-06H1: a Purchase Return "from purchase" row must keep the exact source PurchaseItem id, otherwise the server
// cannot take the saved line values / original header-discount share and the refund over-credits the supplier.
import { describe, expect, it } from "vitest";

import { toPresetItems } from "../../utils/purchaseReturnMapping";

const item = (extra = {}) => ({
  purchase_item_id: 41, product_id: 7, product_name: "A", purchased_qty: 10, already_returned_qty: 4,
  returnable_qty: 6, unit: "Nos", rate: 100, tax_pct: 18, tracking_mode: "quantity" as const, ...extra,
});

describe("purchase return preset rows", () => {
  it("carry the source purchase item id and the remaining quantity (partial return after earlier returns)", () => {
    const [row] = toPresetItems([item()]);
    expect(row.purchase_item_id).toBe(41);
    expect(row.qty).toBe(6);
    expect(row.rate).toBe(100);
    expect(row.tax_pct).toBe(18);
  });

  it("carries the saved line discount percent so the line is not repriced or discounted twice", () => {
    const [row] = toPresetItems([item({ discount_pct: 10 })]);
    expect(row.dis_pct).toBe(10);
  });

  it("fully returned and serial/IMEI lines are not offered; legacy rows without an id stay unlinked", () => {
    const rows = toPresetItems([
      item({ purchase_item_id: 1, returnable_qty: 0 }),
      item({ purchase_item_id: 2, tracking_mode: "imei" }),
      item({ purchase_item_id: undefined }),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0].purchase_item_id).toBeNull();
  });
});
