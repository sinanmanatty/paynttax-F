import { describe, expect, it } from "vitest";
import {
  allocateHeaderDiscountUnits, buildMinimumCheckLines, headerDiscountBaseUnits, posPaymentApprovalItems,
  restaurantApprovalItems, toScaled, units4ToString,
} from "./minimumPriceLines";

// Reference values produced by the server's own repository/billing/taxCalculation.py
// (header_discount_base + allocate_header_discount) for the same inputs.
const SERVER = {
  three: { items: [{ qty: 1, rate: 55, discount_pct: 0 }, { qty: 3, rate: 12.5, discount_pct: 10 },
                   { qty: 2, rate: 0.33333, discount_pct: 0 }], discount: 10,
           bases: ["55.0000", "33.7500", "0.6667"], shares: ["6.1510", "3.7745", "0.0745"] },
  thirds: { items: [{ qty: 1, rate: 10 }, { qty: 1, rate: 10 }, { qty: 1, rate: 10 }], discount: 10,
            bases: ["10.0000", "10.0000", "10.0000"], shares: ["3.3333", "3.3333", "3.3334"] },
  overshoot: { items: [{ qty: 1, rate: 0.0001 }, { qty: 1, rate: 0.0001 }, { qty: 1, rate: 0.0001 }],
               discount: 0.0003, bases: ["0.0001", "0.0001", "0.0001"], shares: ["0.0001", "0.0001", "0.0001"] },
  zeroLine: { items: [{ qty: 1, rate: 0 }, { qty: 2, rate: 60, discount_pct: 25 }], discount: 30,
              bases: ["0.0000", "90.0000"], shares: ["0.0000", "30.0000"] },
  odd: { items: [{ qty: 7, rate: 3.3333, discount_pct: 12.5 }, { qty: 0.75, rate: 19.99, discount_pct: 0 },
                 { qty: 13, rate: 1.07, discount_pct: 3 }], discount: 7.77,
         bases: ["20.4165", "14.9925", "13.4927"], shares: ["3.2440", "2.3822", "2.1438"] },
};

describe("header discount allocation (exact port of the server rule)", () => {
  for (const [name, c] of Object.entries(SERVER)) {
    it(`matches the server for "${name}"`, () => {
      const bases = c.items.map(headerDiscountBaseUnits);
      expect(bases.map(units4ToString)).toEqual(c.bases);
      expect(allocateHeaderDiscountUnits(bases, c.discount).map(units4ToString)).toEqual(c.shares);
    });
  }

  it("parses numbers exactly like Decimal(str(value))", () => {
    expect(toScaled(1e-7)).toBe(toScaled("0.0000001"));
    expect(toScaled("12.50")).toBe(toScaled(12.5));
    expect(toScaled(0.1) * 3n).toBe(toScaled("0.3"));          // never binary floating point
  });

  it("refuses a discount larger than the lines, with the server's message", () => {
    expect(() => allocateHeaderDiscountUnits([headerDiscountBaseUnits({ qty: 1, rate: 5 })], 6))
      .toThrow("Invoice discount cannot exceed the invoice value");
  });
});

describe("minimum-check request lines", () => {
  it("undiscounted line: same shape as before (no discount fields)", () => {
    expect(buildMinimumCheckLines([{ product_id: 4, sales_unit_id: 12, rate: 45 }]).lines)
      .toEqual([{ product_id: 4, unit_id: 12, batch_id: null, rate: "45", content: null }]);
    expect(buildMinimumCheckLines([{ product_id: 4, rate: 45, qty: 1 }]).lines[0])
      .toEqual({ product_id: 4, unit_id: null, batch_id: null, rate: "45", content: null, qty: "1" });
  });

  it("line discount is sent as discount_pct with the quantity", () => {
    const { lines, sources } = buildMinimumCheckLines([{ product_id: 4, rate: 60, qty: 2, discount_pct: 25 }]);
    expect(lines[0]).toMatchObject({ rate: "60", qty: "2", discount_pct: "25" });
    expect(lines[0].header_discount_amt).toBeUndefined();
    expect(sources[0]).toEqual({ qty: 2, discount_pct: 25, header_discount_amt: null });
  });

  it("header discount is allocated over every posted line, checked lines carry their share", () => {
    const { lines } = buildMinimumCheckLines(SERVER.three.items.map((i, n) => ({ ...i, product_id: n + 1 })), 10);
    expect(lines.map((l) => l.header_discount_amt)).toEqual(SERVER.three.shares);
  });

  it("an unchecked line (bundle / combo / no product) still takes its share", () => {
    const items = [{ product_id: 1, qty: 1, rate: 10, min_check: false }, { product_id: 2, qty: 1, rate: 10 },
                   { qty: 1, rate: 10 }];
    const { lines } = buildMinimumCheckLines(items, 10);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ product_id: 2, header_discount_amt: "3.3333" });
  });
});

describe("screen line mappings", () => {
  it("retail POS sends every cart line in order with the save payload's own values", () => {
    const cart = [{ id: 4, price: 60, qty: 2, discount_pct: 25, sales_unit_id: 12 },
                  { id: 7, rate: 30, qty: 1, bundle_id: 3 }, { id: 9, price: 5, qty: 1, isFeeLine: true }];
    expect(posPaymentApprovalItems(cart).map((i) => [i.product_id, i.rate, i.qty, i.discount_pct, i.min_check]))
      .toEqual([[4, 60, 2, 25, true], [7, 30, 1, 0, false], [9, 5, 1, 0, false]]);
  });

  it("restaurant POS uses the KOT lines, drops fee lines and never checks combo lines", () => {
    const cart = [{ product_id: 4, rate: 60, qty: 2, discount_pct: 25, kot_item_id: 1 },
                  { product_id: 5, rate: 9, qty: 1, isComboComponent: true, kot_item_id: 2 },
                  { product_id: 6, rate: 3, qty: 1 },                         // not sent to the kitchen: not billed
                  { product_id: 8, rate: 2, qty: 1, isFeeLine: true, kot_item_id: 3 }];
    expect(restaurantApprovalItems(cart).map((i) => [i.product_id, i.min_check])).toEqual([[4, true], [5, false]]);
    expect(restaurantApprovalItems([{ product_id: 6, rate: 3, qty: 1 }]).map((i) => i.product_id)).toEqual([6]);
  });
});
