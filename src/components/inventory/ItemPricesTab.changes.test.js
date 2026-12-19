import { describe, expect, it } from "vitest";
import { isChanged } from "./ItemPricesTab";

const row = { selling_price_exc_tax: 10, selling_price_inc_tax: 11, mrp: 12 };

describe("a typed cell on the item price sheet", () => {
  it("an empty MRP still clears a set one; an empty price is never a change", () => {
    expect(isChanged(row, "mrp", "", "exclusive")).toBe(true);
    expect(isChanged({ ...row, mrp: null }, "mrp", "", "exclusive")).toBe(false);
    expect(isChanged(row, "price", "", "exclusive")).toBe(false);
  });
});
