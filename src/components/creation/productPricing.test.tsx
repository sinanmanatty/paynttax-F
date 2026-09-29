// Product Pricing calculation tests -- Create Item > Pricing tab (Product
// Pricing integrity fixes, from the Product Pricing audit). Exercises the
// real calculatePricing()/resolveTaxMasterIdAfterManualRate() functions
// exported from productForm.tsx, not a reimplementation, so these tests
// fail if the actual pricing logic regresses.
import { describe, expect, it } from "vitest";
import {
  DEFAULT,
  calculatePricing,
  resolveTaxMasterIdAfterManualRate,
  type TaxMasterOption,
} from "./productForm";

describe("calculatePricing — normal margin (Calculate Tax on Margin OFF)", () => {
  it("Cost 100, Margin 20%, Tax 18% => Margin 20, Exc 120, Inc 141.60", () => {
    const next = calculatePricing(
      {
        ...DEFAULT,
        is_tax_on_margin: false,
        purchase_cost: "100",
        margin_percent: "20",
        sale_tax_percent: "18",
      },
      "margin_percent",
    );
    expect(next.margin_amount).toBe("20");
    expect(next.selling_price_exc_tax).toBe("120");
    expect(next.selling_price_inc_tax).toBe("141.6");
  });
});

describe("calculatePricing — Calculate Tax on Margin ON", () => {
  it("Cost 100, Margin 20%, Tax 18% => tax only on the 20 margin => Inc 123.60", () => {
    const next = calculatePricing(
      {
        ...DEFAULT,
        is_tax_on_margin: true,
        purchase_cost: "100",
        margin_percent: "20",
        sale_tax_percent: "18",
      },
      "margin_percent",
    );
    expect(next.margin_amount).toBe("20");
    expect(next.selling_price_exc_tax).toBe("120");
    expect(next.selling_price_inc_tax).toBe("123.6");
  });
});

describe("calculatePricing — negative margin (selling below cost)", () => {
  it("Cost 100, Margin -10% => Margin -10, Exc 90 (no longer clamped to 0)", () => {
    const next = calculatePricing(
      {
        ...DEFAULT,
        is_tax_on_margin: false,
        purchase_cost: "100",
        margin_percent: "-10",
      },
      "margin_percent",
    );
    expect(next.margin_amount).toBe("-10");
    expect(next.selling_price_exc_tax).toBe("90");
  });

  it("reverse: Selling Exc set below Purchase Cost derives the matching negative margin", () => {
    const next = calculatePricing(
      {
        ...DEFAULT,
        is_tax_on_margin: false,
        purchase_cost: "100",
        selling_price_exc_tax: "90",
      },
      "selling_price_exc_tax",
    );
    expect(next.margin_amount).toBe("-10");
    expect(next.margin_percent).toBe("-10");
  });
});

describe("calculatePricing — edge cases: no NaN/Infinity", () => {
  it("zero purchase cost", () => {
    const next = calculatePricing(
      { ...DEFAULT, purchase_cost: "0", margin_percent: "20", sale_tax_percent: "18" },
      "margin_percent",
    );
    expect(next.margin_amount).toBe("0");
    expect(next.selling_price_exc_tax).toBe("0");
    expect(next.selling_price_inc_tax).toBe("0");
    expect(Number.isFinite(Number(next.selling_price_inc_tax))).toBe(true);
  });

  it("blank sale tax", () => {
    const next = calculatePricing(
      { ...DEFAULT, purchase_cost: "100", margin_percent: "20", sale_tax_percent: "" },
      "margin_percent",
    );
    expect(next.selling_price_exc_tax).toBe("120");
    expect(next.selling_price_inc_tax).toBe("120");
    expect(Number.isFinite(Number(next.selling_price_inc_tax))).toBe(true);
  });

  it("zero margin", () => {
    const next = calculatePricing(
      { ...DEFAULT, purchase_cost: "100", margin_percent: "0", sale_tax_percent: "18" },
      "margin_percent",
    );
    expect(next.margin_amount).toBe("0");
    expect(next.selling_price_exc_tax).toBe("100");
  });
});

describe("resolveTaxMasterIdAfterManualRate — Tax Master / manual rate consistency", () => {
  const taxes: TaxMasterOption[] = [
    { id: 1, sales_rate: 5, purchase_rate: 5 },
    { id: 2, sales_rate: 18, purchase_rate: 18 },
  ];

  it("selecting a master then leaving the rate untouched keeps the master", () => {
    const id = resolveTaxMasterIdAfterManualRate(taxes, "1", "5", "sales_rate");
    expect(id).toBe("1");
  });

  it("manually entering a rate that no longer matches the selected master clears it", () => {
    // Selected master = GST 5% (id 1), user then types 18 by hand.
    const id = resolveTaxMasterIdAfterManualRate(taxes, "1", "18", "sales_rate");
    expect(id).toBe("");
  });

  it("no master selected stays cleared regardless of the typed rate", () => {
    const id = resolveTaxMasterIdAfterManualRate(taxes, "", "18", "sales_rate");
    expect(id).toBe("");
  });

  it("applies the same rule to Purchase Tax Master via purchase_rate", () => {
    const kept = resolveTaxMasterIdAfterManualRate(taxes, "2", "18", "purchase_rate");
    expect(kept).toBe("2");
    const cleared = resolveTaxMasterIdAfterManualRate(taxes, "2", "5", "purchase_rate");
    expect(cleared).toBe("");
  });
});
