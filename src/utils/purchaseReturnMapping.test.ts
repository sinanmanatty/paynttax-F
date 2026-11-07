// ACC-06H1 final: per-purchase_item_id quantity validation + save payload mapping of the Purchase Return screen.
import { describe, expect, it } from "vitest";

import { findOverReturn, toPresetItems, toReturnItemPayload } from "./purchaseReturnMapping";

// Same product (7) bought on two purchase lines: 5 returnable on line 1, 2 returnable on line 2.
const lines = [
  { purchase_item_id: 1, product_id: 7, returnable_qty: 5 },
  { purchase_item_id: 2, product_id: 7, returnable_qty: 2 },
];

describe("findOverReturn", () => {
  it("linked rows are validated per purchase line, not per product total", () => {
    // product total returnable is 7, but line 2 only has 2.
    const msg = findOverReturn(lines, [{ product_id: 7, product_name: "W", qty: 3, purchase_item_id: 2 }]);
    expect(msg).toContain("exceeds returnable qty (2)");
  });

  it("each line may use its own quantity", () => {
    expect(findOverReturn(lines, [
      { product_id: 7, qty: 5, purchase_item_id: 1 },
      { product_id: 7, qty: 2, purchase_item_id: 2 },
    ])).toBeNull();
  });

  it("repeated rows of the same purchase line are aggregated", () => {
    const msg = findOverReturn(lines, [
      { product_id: 7, product_name: "W", qty: 3, purchase_item_id: 2 },
      { product_id: 7, product_name: "W", qty: 1, purchase_item_id: 2 },
    ]);
    expect(msg).toContain("(4)");
  });

  it("rows that each fit but together exceed the line are rejected with the cumulative quantity", () => {
    const msg = findOverReturn(lines, [
      { product_id: 7, product_name: "W", qty: 1, purchase_item_id: 2 },
      { product_id: 7, product_name: "W", qty: 2, purchase_item_id: 2 },
    ]);
    expect(msg).toContain("return qty (3) exceeds returnable qty (2)");
  });

  it("unlinked row falls back to the product's total returnable", () => {
    expect(findOverReturn(lines, [{ product_id: 7, qty: 7 }])).toBeNull();
    expect(findOverReturn(lines, [{ product_id: 7, product_name: "W", qty: 8 }])).toContain("exceeds returnable qty (7)");
  });
});

describe("payload mapping", () => {
  it("toPresetItems carries purchase_item_id and saved line discount", () => {
    const [p] = toPresetItems([{
      purchase_item_id: 9, product_id: 7, product_name: "W", product_code: "W1", returnable_qty: 2, purchased_qty: 5,
      already_returned_qty: 3, unit: "Nos", rate: 10, tax_pct: 18, discount_pct: 10, tracking_mode: "quantity",
    } as any]);
    expect(p.purchase_item_id).toBe(9);
    expect(p.dis_pct).toBe(10);
  });

  it("toReturnItemPayload preserves purchase_item_id (and omits it for standalone rows)", () => {
    const base = { product_id: 7, product_name: "W", product_code: "W1", qty: 2, unit: "Nos", rate: 10, discount_pct: 0, tax_id: 7, tax_pct: 18 };
    expect(toReturnItemPayload({ ...base, purchase_item_id: 9 }).purchase_item_id).toBe(9);
    expect(toReturnItemPayload(base).purchase_item_id).toBeUndefined();
  });
});
