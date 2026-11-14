// ACC-06H1: the preview must equal what the server saves (same numbers as
// backend tests/integration/test_acc06h1_purchase_return_source_values.py).
import { describe, expect, it } from "vitest";

import { previewSourceReturn, type SourceLine, type SourceLineValues } from "./purchaseReturnSourcePreview";

// 10 x 100 @18%: amount 1000, VAT 180, total 1180, original header discount share 100 (payable 1080).
const line = (extra: Partial<SourceLine> = {}): SourceLine => ({
  purchase_item_id: 1, purchased_qty: 10, returned_linked_qty: 0, amount: 1000, discount_amt: 0, tax_amt: 180,
  total: 1180, header_discount_share: 100, returned_amount: 0, returned_discount_amt: 0, returned_tax_amt: 0,
  returned_total: 0, ...extra,
});
const refund = (r: ReturnType<typeof previewSourceReturn>, idx = 0) =>
  r.lines[idx].total - (r.headerDiscount ?? 0);

describe("purchase return source preview", () => {
  it("full return: header discount applied once, refund equals the original payable", () => {
    const r = previewSourceReturn([line()], [{ purchase_item_id: 1, qty: 10 }]);
    expect(r.headerDiscount).toBe(100);
    expect(r.lines[0]).toEqual({ amount: 1000, discount_amount: 0, tax_amount: 180, total: 1180 });
    expect(refund(r)).toBeCloseTo(1080, 4);
  });

  it("partial return: proportional discount and saved VAT", () => {
    const r = previewSourceReturn([line()], [{ purchase_item_id: 1, qty: 4 }]);
    expect(r.headerDiscount).toBe(40);
    expect(r.lines[0].tax_amount).toBe(72);
    expect(refund(r)).toBeCloseTo(432, 4);
  });

  it("later return after earlier ones takes the remainder (original VAT reverses to the saved total)", () => {
    const first = previewSourceReturn([line()], [{ purchase_item_id: 1, qty: 7 }]);
    const after = line({
      returned_linked_qty: 7, returned_amount: first.lines[0].amount, returned_discount_amt: first.lines[0].discount_amount,
      returned_tax_amt: first.lines[0].tax_amount, returned_total: first.lines[0].total,
    });
    const second = previewSourceReturn([after], [{ purchase_item_id: 1, qty: 3 }]);
    expect(first.lines[0].tax_amount + second.lines[0].tax_amount).toBeCloseTo(180, 4);
    expect((first.headerDiscount ?? 0) + (second.headerDiscount ?? 0)).toBeCloseTo(100, 4);
    expect(refund(first) + refund(second)).toBeCloseTo(1080, 4);
  });

  it("final return absorbs the rounding remainder: three returns of 1 of 3 sum exactly", () => {
    let state: SourceLine = { ...line(), purchase_item_id: 2, purchased_qty: 3, amount: 300, tax_amt: 54, total: 354, header_discount_share: 10 };
    const discounts: number[] = [];
    let total = 0;
    for (let k = 0; k < 3; k++) {
      const r = previewSourceReturn([state], [{ purchase_item_id: 2, qty: 1 }]);
      discounts.push(r.headerDiscount!);
      total += refund(r);
      const v = r.lines[0];
      state = {
        ...state, returned_linked_qty: k + 1 + 0, returned_amount: (state.returned_amount ?? 0) + v.amount,
        returned_discount_amt: (state.returned_discount_amt ?? 0) + v.discount_amount,
        returned_tax_amt: (state.returned_tax_amt ?? 0) + v.tax_amount, returned_total: (state.returned_total ?? 0) + v.total,
      };
    }
    expect(discounts).toEqual([3.3333, 3.3334, 3.3333]);
    expect(discounts.reduce((a, b) => a + b, 0)).toBeCloseTo(10, 4);
    expect(total).toBeCloseTo(344, 4); // 354 - 10, never above the original payable
  });

  it("line discount is not applied twice: saved line values are used as they are", () => {
    // 10 x 100 less 10% line discount (100): amount 1000, discount 100, tax 162 on 900, total 1062, header share 90
    const l = line({ discount_amt: 100, tax_amt: 162, total: 1062, header_discount_share: 90 });
    const r = previewSourceReturn([l], [{ purchase_item_id: 1, qty: 5 }]);
    expect(r.lines[0]).toEqual({ amount: 500, discount_amount: 50, tax_amount: 81, total: 531 });
    expect(r.headerDiscount).toBe(45);
  });

  it("unlinked / unpriced / zero-qty lines are left to the normal calculation", () => {
    expect(previewSourceReturn([line()], [{ purchase_item_id: null, qty: 5 }]).headerDiscount).toBeNull();
    expect(previewSourceReturn([line({ total: 0 })], [{ purchase_item_id: 1, qty: 5 }]).headerDiscount).toBeNull();
    expect(previewSourceReturn([line()], [{ purchase_item_id: 1, qty: 0 }]).headerDiscount).toBeNull();
  });

  it("cannot exceed what is left (over-request is clamped to the remaining quantity)", () => {
    const l = line({ returned_linked_qty: 8, returned_amount: 800, returned_tax_amt: 144, returned_total: 944 });
    const r = previewSourceReturn([l], [{ purchase_item_id: 1, qty: 5 }]);
    expect(r.lines[0].total).toBe(236);
    expect(r.headerDiscount).toBe(20);
  });
});

// UOM Phase 6: a source line with a frozen unit snapshot is measured in its base unit, like the server (same numbers
// as backend tests/integration/test_uom_phase6_returns.py: 1 Bag = 100 KG at 8000, 10% line discount, 18% VAT).
const BAG = 13;
const KG = 12;
const bag = (extra: Partial<SourceLine> = {}): SourceLine => ({
  purchase_item_id: 9, purchased_qty: 1, returned_linked_qty: 0, amount: 8000, discount_amt: 800, tax_amt: 1296,
  total: 8496, header_discount_share: 400, returned_amount: 0, returned_discount_amt: 0, returned_tax_amt: 0,
  returned_total: 0, entered_unit_id: BAG, base_unit_id: KG, conversion_factor: "100.000000000",
  already_returned_base_qty: "0", ...extra,
});
const quarter = { amount: 2000, discount_amount: 200, tax_amount: 324, total: 2124 };
const half = { amount: 4000, discount_amount: 400, tax_amount: 648, total: 4248 };
// The line as get_returnable_items reports it after an active return of `baseQty` base units with values `v`.
const afterReturn = (l: SourceLine, v: SourceLineValues, baseQty: number): SourceLine => {
  const returnedBase = Number(l.already_returned_base_qty ?? 0) + baseQty;
  return {
    ...l,
    already_returned_base_qty: String(returnedBase),
    returned_linked_qty: returnedBase / Number(l.conversion_factor),
    returned_amount: (l.returned_amount ?? 0) + v.amount,
    returned_discount_amt: (l.returned_discount_amt ?? 0) + v.discount_amount,
    returned_tax_amt: (l.returned_tax_amt ?? 0) + v.tax_amount,
    returned_total: (l.returned_total ?? 0) + v.total,
  };
};

describe("purchase return source preview: converted unit (frozen UOM snapshot)", () => {
  it("base-unit quantity: 25 KG of a 100 KG Bag previews a quarter of the saved line, not the whole Bag", () => {
    const r = previewSourceReturn([bag()], [{ purchase_item_id: 9, qty: 25, return_unit_id: KG }]);
    expect(r.lines[0]).toEqual(quarter);
    expect(r.headerDiscount).toBe(100);
  });

  it("alternate (purchase) unit: 0.25 Bag previews the same as 25 KG; no unit means the purchase unit", () => {
    const inBag = previewSourceReturn([bag()], [{ purchase_item_id: 9, qty: 0.25, return_unit_id: BAG }]);
    expect(inBag.lines[0]).toEqual(quarter);
    expect(inBag.headerDiscount).toBe(100);
    expect(previewSourceReturn([bag()], [{ purchase_item_id: 9, qty: 0.25 }]).lines[0]).toEqual(quarter);
  });

  it("same unit: the whole Bag in its purchase unit, or a line bought in its base unit, keeps the saved values", () => {
    const whole = previewSourceReturn([bag()], [{ purchase_item_id: 9, qty: 1, return_unit_id: BAG }]);
    expect(whole.lines[0]).toEqual({ amount: 8000, discount_amount: 800, tax_amount: 1296, total: 8496 });
    expect(whole.headerDiscount).toBe(400);
    // bought as 100 KG (purchase unit = base unit, factor 1): 40 KG is 40% with or without the unit
    const kgLine = bag({ purchased_qty: 100, entered_unit_id: KG, conversion_factor: "1" });
    const forty = { amount: 3200, discount_amount: 320, tax_amount: 518.4, total: 3398.4 };
    expect(previewSourceReturn([kgLine], [{ purchase_item_id: 9, qty: 40, return_unit_id: KG }]).lines[0]).toEqual(forty);
    expect(previewSourceReturn([kgLine], [{ purchase_item_id: 9, qty: 40 }]).lines[0]).toEqual(forty);
  });

  it("decimal quantities: 12.5 KG and 0.125 Bag are exact; a 1 Box = 3 Nos line telescopes to its saved values", () => {
    const kg = previewSourceReturn([bag()], [{ purchase_item_id: 9, qty: 12.5, return_unit_id: KG }]);
    expect(kg.lines[0]).toEqual({ amount: 1000, discount_amount: 100, tax_amount: 162, total: 1062 });
    expect(kg.headerDiscount).toBe(50);
    expect(previewSourceReturn([bag()], [{ purchase_item_id: 9, qty: 0.125, return_unit_id: BAG }]).lines[0])
      .toEqual(kg.lines[0]);

    // 1 Box (3 Nos) x 100 @18%, header share 10: three returns of 1 Nos sum exactly to the saved line.
    let box = bag({
      amount: 100, discount_amt: 0, tax_amt: 18, total: 118, header_discount_share: 10,
      entered_unit_id: 21, base_unit_id: 22, conversion_factor: "3",
    });
    const amounts: number[] = [];
    const discounts: number[] = [];
    let total = 0;
    for (let k = 0; k < 3; k++) {
      const r = previewSourceReturn([box], [{ purchase_item_id: 9, qty: 1, return_unit_id: 22 }]);
      amounts.push(r.lines[0].amount);
      discounts.push(r.headerDiscount!);
      total += r.lines[0].total;
      box = afterReturn(box, r.lines[0], 1);
    }
    expect(amounts).toEqual([33.3333, 33.3334, 33.3333]);
    expect(discounts).toEqual([3.3333, 3.3334, 3.3333]);
    expect(total).toBeCloseTo(118, 4);
  });

  it("partial returns: 25 KG, then 0.5 Bag, then the last 25 KG telescope exactly to the saved line", () => {
    let state = bag();
    const seen: SourceLineValues[] = [];
    const discounts: number[] = [];
    for (const [qty, unit, base] of [[25, KG, 25], [0.5, BAG, 50], [25, KG, 25]]) {
      const r = previewSourceReturn([state], [{ purchase_item_id: 9, qty, return_unit_id: unit }]);
      seen.push(r.lines[0]);
      discounts.push(r.headerDiscount!);
      state = afterReturn(state, r.lines[0], base);
    }
    expect(seen).toEqual([quarter, half, quarter]);
    expect(discounts).toEqual([100, 200, 100]);
    expect(state.returned_total).toBe(8496);
  });

  it("rows of the same line in both units add up in base units (25 KG + 0.5 Bag = 75 KG)", () => {
    const r = previewSourceReturn([bag()], [
      { purchase_item_id: 9, qty: 25, return_unit_id: KG },
      { purchase_item_id: 9, qty: 0.5, return_unit_id: BAG },
    ]);
    expect(r.lines[0]).toEqual(quarter);
    expect(r.lines[1]).toEqual(half);
    expect(r.headerDiscount).toBe(300);
  });

  it("fully returned: nothing is left, so the preview is zero (header discount too)", () => {
    const full = afterReturn(bag(), { amount: 8000, discount_amount: 800, tax_amount: 1296, total: 8496 }, 100);
    const r = previewSourceReturn([full], [{ purchase_item_id: 9, qty: 25, return_unit_id: KG }]);
    expect(r.lines[0]).toEqual({ amount: 0, discount_amount: 0, tax_amount: 0, total: 0 });
    expect(r.headerDiscount).toBe(0);
  });

  it("over-request is clamped to what is left: 120 KG after 25 KG previews the last 75 KG", () => {
    const r = previewSourceReturn([afterReturn(bag(), quarter, 25)], [{ purchase_item_id: 9, qty: 120, return_unit_id: KG }]);
    expect(r.lines[0]).toEqual({ amount: 6000, discount_amount: 600, tax_amount: 972, total: 6372 });
    expect(r.headerDiscount).toBe(300);
  });

  it("a unit that is neither the purchase unit nor its base unit is left to the server (no preview)", () => {
    const r = previewSourceReturn([bag()], [{ purchase_item_id: 9, qty: 25, return_unit_id: 99 }]);
    expect(r.lines[0]).toBeUndefined();
    expect(r.headerDiscount).toBeNull();
  });

  it("a line without a unit snapshot keeps the purchase-unit measure (return_unit_id is not used)", () => {
    const r = previewSourceReturn([line()], [{ purchase_item_id: 1, qty: 4, return_unit_id: KG }]);
    expect(r.lines[0]).toEqual({ amount: 400, discount_amount: 0, tax_amount: 72, total: 472 });
    expect(r.headerDiscount).toBe(40);
  });
});
