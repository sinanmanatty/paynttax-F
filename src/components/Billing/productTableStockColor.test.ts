import { describe, expect, it } from "vitest";
import { isRowOutOfStock } from "./ProductTable";

describe("isRowOutOfStock (red product name)", () => {
  it("a pulled row with no stock_qty is NOT red when the product has stock", () => {
    expect(isRowOutOfStock({ stock_qty: "", is_inventory_tracked: true }, { stock_qty: 14 })).toBe(false);
  });

  it("a pulled row is NOT red while the stock is still unknown", () => {
    expect(isRowOutOfStock({ stock_qty: "", is_inventory_tracked: true }, undefined)).toBe(false);
    expect(isRowOutOfStock({ stock_qty: undefined }, { stock_qty: null })).toBe(false);
  });

  it("is red when the product is tracked and really out of stock", () => {
    expect(isRowOutOfStock({ stock_qty: 0, is_inventory_tracked: true }, undefined)).toBe(true);
    expect(isRowOutOfStock({ stock_qty: "", is_inventory_tracked: true }, { stock_qty: 0 })).toBe(true);
    expect(isRowOutOfStock({ stock_qty: -2 }, undefined)).toBe(true);
  });

  it("a service / non-inventory product is never red", () => {
    expect(isRowOutOfStock({ stock_qty: "", is_inventory_tracked: true }, { stock_qty: 0, is_non_inventory: true })).toBe(false);
    expect(isRowOutOfStock({ stock_qty: 0, is_inventory_tracked: false }, undefined)).toBe(false);
  });

  it("a row's own stock wins over the cache", () => {
    expect(isRowOutOfStock({ stock_qty: 5 }, { stock_qty: 0 })).toBe(false);
  });
});
