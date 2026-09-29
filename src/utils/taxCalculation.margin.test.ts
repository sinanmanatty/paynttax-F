// Parity tests: the frontend preview mirror must give the same numbers as
// backend repository/billing/taxCalculation.py::calc_sales_tax_item
// (see tests/integration/test_tax_on_margin_2026_09_23.py for the same
// cases asserted server-side).
import { describe, expect, it } from "vitest";
import {
  calcSalesTaxLine,
  calcTaxLine,
  isMarginEligibleProduct,
  previewMarginCostBasis,
} from "./taxCalculation";
import { calcPreviewSalesLine, registerMarginProducts } from "./marginPreview";

describe("calcSalesTaxLine", () => {
  it("normal line is identical to calcTaxLine", () => {
    const item = { qty: 3, rate: 120, tax_pct: 18, discount_pct: 10 };
    const a = calcTaxLine(item, "exclusive");
    const b = calcSalesTaxLine(item, "exclusive");
    expect(b).toMatchObject(a);
    expect(b.taxable_base).toBe(b.net);
    expect(b.is_tax_on_margin).toBe(false);
  });

  it("exclusive margin 120 over 100 @18%", () => {
    const r = calcSalesTaxLine({ qty: 1, rate: 120, tax_pct: 18 }, "exclusive", 100);
    expect(r).toMatchObject({ taxable_base: 20, tax_amt: 3.6, total: 123.6, net: 120, is_tax_on_margin: true });
  });

  it("negative margin never yields negative tax", () => {
    const r = calcSalesTaxLine({ qty: 1, rate: 90, tax_pct: 18 }, "exclusive", 100);
    expect(r).toMatchObject({ taxable_base: 0, tax_amt: 0, total: 90 });
  });

  it("inclusive 118 over 100 @18%", () => {
    const r = calcSalesTaxLine({ qty: 1, rate: 118, tax_pct: 18 }, "inclusive", 100);
    expect(r.taxable_base).toBeCloseTo(15.2542, 4);
    expect(r.tax_amt).toBeCloseTo(2.7458, 4);
    expect(r.total).toBe(118);
  });

  it.each([100, 90])("inclusive gross %s over cost 100 -> 0 tax", (g) => {
    const r = calcSalesTaxLine({ qty: 1, rate: g, tax_pct: 18 }, "inclusive", 100);
    expect(r.taxable_base).toBe(0);
    expect(r.tax_amt).toBe(0);
    expect(r.total).toBe(g);
  });

  it("qty and line discount reduce the margin", () => {
    const r = calcSalesTaxLine({ qty: 2, rate: 120, tax_pct: 18, discount_pct: 10 }, "exclusive", 200);
    expect(r.taxable_base).toBe(16);
    expect(r.tax_amt).toBe(2.88);
  });
});

describe("preview cost resolution", () => {
  const margin = { is_tax_on_margin: true, item_type: "product", is_non_inventory: false, purchase_cost: 100 };

  it("eligibility mirrors backend", () => {
    expect(isMarginEligibleProduct(margin)).toBe(true);
    expect(isMarginEligibleProduct({ ...margin, item_type: "service" })).toBe(false);
    expect(isMarginEligibleProduct({ ...margin, is_non_inventory: true })).toBe(false);
    expect(isMarginEligibleProduct({ ...margin, is_tax_on_margin: false })).toBe(false);
  });

  it("batch cost > product cost > null", () => {
    expect(previewMarginCostBasis(margin, 110)).toBe(110);
    expect(previewMarginCostBasis(margin, 0)).toBe(100);
    expect(previewMarginCostBasis({ ...margin, purchase_cost: 0 }, 0)).toBeNull();
  });

  it("POS mixed cart: each line on its own basis", () => {
    registerMarginProducts([
      { id: 9001, ...margin },
      { id: 9002, is_tax_on_margin: false, item_type: "product", purchase_cost: 100 },
    ]);
    const m = calcPreviewSalesLine({ product_id: 9001, qty: 1, rate: 120, tax_pct: 18 });
    const n = calcPreviewSalesLine({ product_id: 9002, qty: 1, rate: 120, tax_pct: 18 });
    expect(m.tax_amt).toBe(3.6);
    expect(n.tax_amt).toBe(21.6);
  });
});
