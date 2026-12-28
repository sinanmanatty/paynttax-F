import { describe, expect, it } from "vitest";
import { previewUnitReturn } from "./purchaseReturnMapping";

const lines = [{ purchase_item_id: 7, purchased_qty: 2, amount: 2000, discount_amt: 0, tax_amt: 360, total: 2360 }];
const units = [{ id: 1, purchase_item_id: 7 }, { id: 2, purchase_item_id: 7 }];

describe("value of exact units picked for a supplier return", () => {
  it("is nothing until a unit is picked", () => {
    expect(previewUnitReturn(lines, units, [])).toBeNull();
  });

  it("takes each unit's share of the purchase line", () => {
    expect(previewUnitReturn(lines, units, [2])).toEqual({ total: 1180, tax: 180, taxable: 1000, headerDiscount: 0 });
    expect(previewUnitReturn(lines, units, [1, 2])).toEqual({ total: 2360, tax: 360, taxable: 2000, headerDiscount: 0 });
  });
});
