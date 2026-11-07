// ACC-06H1: the preview must equal what the server saves (same numbers as
// backend tests/integration/test_acc06h1_purchase_return_source_values.py).
import { describe, expect, it } from "vitest";

import { previewSourceReturn, type SourceLine } from "./purchaseReturnSourcePreview";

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
