import { describe, expect, it } from "vitest";
import { hasPayableItems, posLineTaxId } from "./posCheckoutGuards";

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
