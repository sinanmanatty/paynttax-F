import { describe, expect, it } from "vitest";
import { getPaymentBlock, hasPayableItems, isKnownOutOfStock, posLineTaxId, posStockFor } from "./posCheckoutGuards";

describe("hasPayableItems", () => {
  it("is false for an empty or missing cart", () => {
    expect(hasPayableItems([])).toBe(false);
    expect(hasPayableItems(undefined)).toBe(false);
  });
  it("is false when every line has zero quantity", () => {
    expect(hasPayableItems([{ qty: 0 }, { qty: "0" }, {}])).toBe(false);
  });
  it("is true when at least one line has quantity", () => {
    expect(hasPayableItems([{ qty: 0 }, { qty: 2 }])).toBe(true);
  });
});

describe("posLineTaxId", () => {
  const line = { default_sales_tax_id: 7, default_sales_tax_rate: 18, tax_pct: 18 };
  it("sends the Tax Master id while the line still carries the master rate", () => {
    expect(posLineTaxId(line, false)).toBe(7);
    expect(posLineTaxId({ ...line, default_sales_tax_id: "7", tax_pct: "18.0" }, false)).toBe(7);
  });
  it("keeps a manually changed tax % as manual (no tax_id)", () => {
    expect(posLineTaxId({ ...line, tax_pct: 5 }, false)).toBeUndefined();
  });
  it("sends nothing without a Tax Master reference or rate", () => {
    expect(posLineTaxId({ tax_pct: 18 }, false)).toBeUndefined();
    expect(posLineTaxId({ default_sales_tax_id: 0, default_sales_tax_rate: 0, tax_pct: 0 }, false)).toBeUndefined();
    expect(posLineTaxId({ default_sales_tax_id: 7, tax_pct: 18 }, false)).toBeUndefined();
    expect(posLineTaxId(undefined, false)).toBeUndefined();
  });
  it("never re-rates KOT-sourced bills", () => {
    expect(posLineTaxId(line, true)).toBeUndefined();
  });
});

describe("POS stock lookup", () => {
  it("is unknown, never 0, when the stock report could not be loaded", () => {
    expect(posStockFor(null, 5)).toBeNull();
    expect(isKnownOutOfStock(posStockFor(null, 5))).toBe(false);
  });
  it("reads the loaded figure and treats a product missing from the report as 0", () => {
    const map = new Map([[5, 3]]);
    expect(posStockFor(map, 5)).toBe(3);
    expect(posStockFor(map, 6)).toBe(0);
  });
  it("is out of stock only for a known figure of 0 or less", () => {
    expect(isKnownOutOfStock(0)).toBe(true);
    expect(isKnownOutOfStock(-2)).toBe(true);
    expect(isKnownOutOfStock(1)).toBe(false);
    expect(isKnownOutOfStock(undefined)).toBe(true);
  });
});

describe("getPaymentBlock", () => {
  const line = { qty: 1, name: "Rice" };
  it("asks for an employee first and opens the picker", () => {
    expect(getPaymentBlock([line], false)).toEqual({ message: "Please select an employee", openEmployee: true });
    expect(getPaymentBlock([], false)?.openEmployee).toBe(true);
  });
  it("blocks an empty or zero-quantity cart", () => {
    expect(getPaymentBlock([], true)).toEqual({ message: "Add at least one item before payment." });
    expect(getPaymentBlock([{ qty: 0 }], true)?.message).toBe("Add at least one item before payment.");
  });
  it("allows a normal cart", () => {
    expect(getPaymentBlock([line], true)).toBeNull();
  });
  it("blocks a serial line with no units chosen", () => {
    const r = getPaymentBlock([{ qty: 1, name: "Phone", tracking_mode: "imei" }], true);
    expect(r).toEqual({ message: "Phone: select the exact unit(s) before checkout." });
  });
  it("blocks a serial line whose unit count differs from qty", () => {
    expect(getPaymentBlock([{ qty: 2, product_name: "Laptop", tracking_mode: "serial", unit_ids: [1] }], true)?.message)
      .toBe("Laptop: select the exact unit(s) before checkout.");
    expect(getPaymentBlock([{ qty: 1, tracking_mode: "serial", unit_ids: [] }], true)?.message)
      .toBe("Item: select the exact unit(s) before checkout.");
  });
  it("allows a serial line with matching units", () => {
    expect(getPaymentBlock([{ qty: 2, tracking_mode: "serial", unit_ids: [1, 2] }], true)).toBeNull();
  });
  it("ignores unit ids on quantity-tracked lines", () => {
    expect(getPaymentBlock([{ qty: 3, tracking_mode: "quantity" }], true)).toBeNull();
  });
});
