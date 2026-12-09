import { describe, expect, it } from "vitest";
import { isChanged } from "./ItemPricesTab";

const row = { selling_price_exc_tax: 10, selling_price_inc_tax: 11, mrp: 12, min_selling_rate: 9 };

describe("a typed cell on the item price sheet", () => {
  it("an empty Lowest price clears one that is set", () => {
    expect(isChanged(row, "min_selling_rate", "", "exclusive")).toBe(true);
  });

  it("an empty Lowest price is no change when none is set (the server keeps 0)", () => {
    expect(isChanged({ ...row, min_selling_rate: 0 }, "min_selling_rate", "", "exclusive")).toBe(false);
    expect(isChanged({ ...row, min_selling_rate: null }, "min_selling_rate", "", "exclusive")).toBe(false);
  });

  it("an empty MRP still clears a set one; an empty price is never a change", () => {
    expect(isChanged(row, "mrp", "", "exclusive")).toBe(true);
    expect(isChanged({ ...row, mrp: null }, "mrp", "", "exclusive")).toBe(false);
    expect(isChanged(row, "price", "", "exclusive")).toBe(false);
  });
});
