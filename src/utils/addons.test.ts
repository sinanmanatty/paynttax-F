import { describe, it, expect } from "vitest";
import { addonCartProduct, addonDisplayPrice, addonsTotal, displayIncTaxPrice, offeredAddons } from "./addons";

const cheese = { product_id: 7, name: "Extra Cheese", selling_price_exc_tax: 30 };

describe("add-on helpers", () => {
  it("uses the catalog entry (branch price, tax) when the screen has it", () => {
    const entry = { id: 7, name: "Extra Cheese", price: 35, tax_pct: 5 };
    expect(addonCartProduct(cheese, [entry])).toBe(entry);
  });

  it("falls back to the offer when the item is not in the visible catalog", () => {
    const p = addonCartProduct(cheese, []);
    expect(p).toMatchObject({ id: 7, name: "Extra Cheese", price: 30 });
  });

  it("hides add-ons marked unavailable on this screen, keeps unknown ones", () => {
    const dish = { addons: [cheese, { product_id: 8, name: "Fries" }] };
    expect(offeredAddons(dish, [{ id: 8, is_available: false }]).map((a) => a.product_id)).toEqual([7]);
    expect(offeredAddons({}, [])).toEqual([]);
  });

  it("computes tax-inclusive display prices matching the cart", () => {
    expect(displayIncTaxPrice({ price: 100, tax_pct: 5 })).toBeCloseTo(105);
    expect(addonDisplayPrice({ product_id: 9, name: "Cola" }, [{ id: 9, price: 40, tax_pct: 18 }])).toBeCloseTo(47.2);
    expect(addonDisplayPrice({ product_id: 9, name: "Cola", selling_price_inc_tax: 47.2, selling_price_exc_tax: 40 }, [])).toBeCloseTo(47.2);
  });

  it("totals the displayed prices", () => {
    expect(addonsTotal([cheese, { product_id: 8, name: "Fries", selling_price_exc_tax: 60 }], [])).toBe(90);
  });
});
