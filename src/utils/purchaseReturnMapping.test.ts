// ACC-06H1 final: per-purchase_item_id quantity validation + save payload mapping of the Purchase Return screen.
import { describe, expect, it } from "vitest";

import { findOverReturn, toPresetItems, toReturnItemPayload, toSourceRequests } from "./purchaseReturnMapping";
import { previewSourceReturn } from "./purchaseReturnSourcePreview";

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

// UOM Phase 6: a converted line is checked in its frozen base unit, like the server's strict base-quantity guard.
// 1 Bag = 100 Kilogram; unit ids: Bag 13, Kilogram 12.
const bagLine = (extra = {}) => ({
  purchase_item_id: 9, product_id: 3, returnable_qty: 1, entered_unit_id: 13, base_unit_id: 12,
  base_unit_name: "Kilogram", conversion_factor: "100.000000000", already_returned_base_qty: "0",
  returnable_base_qty: "100", ...extra,
});
const rice = (qty: number, return_unit_id?: number) =>
  ({ product_id: 3, product_name: "Rose Rice", qty, purchase_item_id: 9, return_unit_id });

describe("findOverReturn: converted (UOM) lines", () => {
  it("base-unit quantity: 25 KG of a 1 Bag line is accepted (not compared with 1 Bag)", () => {
    expect(findOverReturn([bagLine()], [rice(25, 12)])).toBeNull();
    expect(findOverReturn([bagLine()], [rice(100, 12)])).toBeNull();
  });

  it("purchase unit: 0.25 Bag and 1 Bag fit (no unit means the purchase unit); 1.5 Bag is reported in Kilogram", () => {
    expect(findOverReturn([bagLine()], [rice(0.25, 13)])).toBeNull();
    expect(findOverReturn([bagLine()], [rice(1, 13)])).toBeNull();
    expect(findOverReturn([bagLine()], [rice(1)])).toBeNull();
    expect(findOverReturn([bagLine()], [rice(1.5, 13)]))
      .toBe('"Rose Rice" return qty (150 Kilogram) exceeds returnable qty (100 Kilogram)');
  });

  it("rows in both units add up in base units", () => {
    expect(findOverReturn([bagLine()], [rice(25, 12), rice(0.75, 13)])).toBeNull();
    expect(findOverReturn([bagLine()], [rice(25, 12), rice(0.75, 13), rice(1, 12)]))
      .toContain("return qty (101 Kilogram) exceeds returnable qty (100 Kilogram)");
  });

  it("partial return after an earlier 25 KG: only the 75 KG left may be returned", () => {
    const left = bagLine({ returnable_qty: 0.75, already_returned_base_qty: "25", returnable_base_qty: "75" });
    expect(findOverReturn([left], [rice(75, 12)])).toBeNull();
    expect(findOverReturn([left], [rice(0.75, 13)])).toBeNull();
    expect(findOverReturn([left], [rice(75.5, 12)])).toContain("(75.5 Kilogram) exceeds returnable qty (75 Kilogram)");
  });

  it("decimal base quantities are compared exactly (strict, like the server)", () => {
    const left = bagLine({ returnable_qty: 0.125, already_returned_base_qty: "87.5", returnable_base_qty: "12.5" });
    expect(findOverReturn([left], [rice(12.5, 12)])).toBeNull();
    expect(findOverReturn([left], [rice(0.125, 13)])).toBeNull();
    expect(findOverReturn([left], [rice(12.500000001, 12)])).toContain("(12.500000001 Kilogram)");
  });

  it("a fully returned line accepts nothing more", () => {
    const full = bagLine({ returnable_qty: 0, already_returned_base_qty: "100", returnable_base_qty: "0" });
    expect(findOverReturn([full], [rice(1, 12)])).toContain("return qty (1 Kilogram) exceeds returnable qty (0 Kilogram)");
  });

  it("a unit that is neither the purchase unit nor its base unit is refused before save", () => {
    expect(findOverReturn([bagLine()], [rice(25, 99)])).toContain("return unit must be the purchased unit or its base unit");
  });

  it("a line without a unit snapshot is checked in its purchase unit as before", () => {
    expect(findOverReturn(lines, [{ product_id: 7, product_name: "W", qty: 3, purchase_item_id: 2, return_unit_id: 12 }]))
      .toContain("exceeds returnable qty (2)");
  });
});

describe("toSourceRequests (refund preview requests of the screen)", () => {
  it("keeps each row's return unit, so 25 KG is previewed as 25 KG and the header discount as a quarter", () => {
    const rows = [
      { product_id: 3, qty: 25, purchase_item_id: 9, return_unit_id: 12 },
      { product_id: 3, qty: 0.5, purchase_item_id: 9 },
      { product_id: 7, qty: 2 },                                            // standalone row: not previewed
      { product_id: 3, qty: 0, purchase_item_id: 9, return_unit_id: 12 },   // nothing to return
    ];
    expect(toSourceRequests(rows)).toEqual([
      { purchase_item_id: 9, qty: 25, return_unit_id: 12 },
      { purchase_item_id: 9, qty: 0.5, return_unit_id: null },
    ]);
    // the page sets the discount field from this: 25 of 100 KG takes a quarter of the 400 header share
    const source = {
      ...bagLine(), purchased_qty: 1, amount: 8000, discount_amt: 800, tax_amt: 1296, total: 8496, header_discount_share: 400,
    };
    expect(previewSourceReturn([source], toSourceRequests([rows[0]])).headerDiscount).toBe(100);
  });
});
