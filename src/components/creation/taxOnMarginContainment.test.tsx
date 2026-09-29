// Tax-on-Margin + below-cost pricing tests for the Create/Edit Item form
// (2026-09-23). The containment pass that disabled the checkbox is
// superseded: billing now honours the flag (backend
// services/billing/marginTaxService.py), so the form only restricts it to
// eligible stock items. File name kept from the containment pass.
import { describe, expect, it } from "vitest";
import {
  DEFAULT,
  belowCostInfo,
  calculatePricing,
  isTaxOnMarginAllowed,
  resolveSaveTimeTaxOnMargin,
} from "./productForm";

const priced = (over: Partial<typeof DEFAULT>, field = "margin_percent") =>
  calculatePricing({ ...DEFAULT, sale_tax_percent: "18", ...over } as typeof DEFAULT, field);

describe("defaults and eligibility", () => {
  it("new products default to tax-on-margin OFF", () => {
    expect(DEFAULT.is_tax_on_margin).toBe(false);
  });

  it("allowed for product / raw material stock items only", () => {
    expect(isTaxOnMarginAllowed("product", false)).toBe(true);
    expect(isTaxOnMarginAllowed("raw_material", false)).toBe(true);
    expect(isTaxOnMarginAllowed("service", false)).toBe(false);
    expect(isTaxOnMarginAllowed("product", true)).toBe(false);
  });

  it("save guard keeps a checked eligible item true and never sends true for ineligible", () => {
    expect(resolveSaveTimeTaxOnMargin("product", false, true)).toBe(true);
    expect(resolveSaveTimeTaxOnMargin("product", false, false)).toBe(false);
    expect(resolveSaveTimeTaxOnMargin("service", false, true)).toBe(false);
    expect(resolveSaveTimeTaxOnMargin("product", true, true)).toBe(false);
  });
});

describe("pricing cases", () => {
  it("CASE 1: cost 100, sell 120, margin OFF -> +20 / +20%, full tax", () => {
    const r = priced({ purchase_cost: "100", selling_price_exc_tax: "120" }, "selling_price_exc_tax");
    expect(r.margin_amount).toBe("20");
    expect(r.margin_percent).toBe("20");
    expect(r.selling_price_inc_tax).toBe("141.6");
  });

  it("CASE 2: cost 100, sell 120, margin ON -> +20 / +20%, tax on 20 only", () => {
    const r = priced(
      { purchase_cost: "100", selling_price_exc_tax: "120", is_tax_on_margin: true },
      "selling_price_exc_tax",
    );
    expect(r.margin_amount).toBe("20");
    expect(r.margin_percent).toBe("20");
    expect(r.selling_price_inc_tax).toBe("123.6");
  });

  it("CASE 3: cost 100, sell 90, margin OFF -> -10 / -10%, warning only", () => {
    const r = priced({ purchase_cost: "100", selling_price_exc_tax: "90" }, "selling_price_exc_tax");
    expect(r.margin_amount).toBe("-10");
    expect(r.margin_percent).toBe("-10");
    expect(r.selling_price_inc_tax).toBe("106.2");
    expect(belowCostInfo(r.selling_price_exc_tax, r.purchase_cost)).toEqual({ loss: 10, lossPct: 10 });
  });

  it("CASE 4: cost 100, sell 90, margin ON -> commercial -10, NO negative tax", () => {
    const r = priced(
      { purchase_cost: "100", selling_price_exc_tax: "90", is_tax_on_margin: true },
      "selling_price_exc_tax",
    );
    expect(r.margin_amount).toBe("-10");
    expect(r.margin_percent).toBe("-10");
    expect(r.selling_price_inc_tax).toBe("90"); // was 88.2 (negative tax) before
  });

  it("CASE 4b: margin ON, Inc 90 below cost 100 -> Exc 90, margin -10 (no tax)", () => {
    const r = priced(
      { purchase_cost: "100", selling_price_inc_tax: "90", is_tax_on_margin: true },
      "selling_price_inc_tax",
    );
    expect(r.selling_price_exc_tax).toBe("90");
    expect(r.margin_amount).toBe("-10");
  });

  it("CASE 4c: margin ON, Inc 118 over cost 100 -> Exc 115.25 (tax on 15.25)", () => {
    const r = priced(
      { purchase_cost: "100", selling_price_inc_tax: "118", is_tax_on_margin: true },
      "selling_price_inc_tax",
    );
    expect(r.selling_price_exc_tax).toBe("115.25");
  });

  it("CASE 5: cost 0, sell 100 -> no NaN / Infinity, no warning", () => {
    const r = priced({ purchase_cost: "0", selling_price_exc_tax: "100" }, "selling_price_exc_tax");
    expect(r.margin_percent).toBe("0");
    expect(Number.isFinite(Number(r.margin_amount))).toBe(true);
    expect(belowCostInfo("100", "0")).toBeNull();
  });

  it("CASE 6: cost 100, sell 100 -> margin 0, no below-cost warning", () => {
    const r = priced({ purchase_cost: "100", selling_price_exc_tax: "100" }, "selling_price_exc_tax");
    expect(r.margin_amount).toBe("0");
    expect(r.margin_percent).toBe("0");
    expect(belowCostInfo(r.selling_price_exc_tax, r.purchase_cost)).toBeNull();
  });

  it("negative margin % entry still drives the prices (no clamping)", () => {
    const r = priced({ purchase_cost: "100", margin_percent: "-10" });
    expect(r.margin_amount).toBe("-10");
    expect(r.selling_price_exc_tax).toBe("90");
    expect(r.selling_price_inc_tax).toBe("106.2");
  });
});
