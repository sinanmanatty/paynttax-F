// Parity tests for the Sales Invoice header-discount preview: same cases as
// backend tests/integration/test_header_discount_2026_09_23.py.
import { describe, expect, it } from "vitest";
import {
  allocateHeaderDiscount,
  calcSalesInvoiceLines,
  calcSalesInvoiceTotals,
  calcSalesTaxLine,
  calcTaxLine,
} from "./taxCalculation";

const line = (rate: number, qty = 1, tax_pct = 18, discount_pct = 0) => ({ qty, rate, tax_pct, discount_pct });

describe("allocateHeaderDiscount", () => {
  it("proportional, exact sum, remainder on last eligible", () => {
    const s = allocateHeaderDiscount([100, 200, 0, 33.33], 10);
    expect(s[0]).toBe(3);
    expect(s[1]).toBe(6.0001);
    expect(s[2]).toBe(0);
    expect(Math.round((s[0] + s[1] + s[3]) * 10000)).toBe(100000);
  });
  it("not an equal split", () => {
    expect(allocateHeaderDiscount([120, 240], 30)).toEqual([10, 20]);
  });
  it("never exceeds a line on a whole-value discount", () => {
    const b = [33.3333, 33.3333, 33.3334];
    const s = allocateHeaderDiscount(b, 100);
    s.forEach((v, i) => expect(v).toBeLessThanOrEqual(b[i]));
    expect(Math.round(s.reduce((a, v) => a + v, 0) * 10000)).toBe(1000000);
  });
});

describe("calcSalesInvoiceLines / totals", () => {
  it("A normal exclusive 120 - 20 => base 100, tax 18", () => {
    const rows = calcSalesInvoiceLines([{ item: line(120) }], "exclusive", 20);
    expect(rows[0]).toMatchObject({ taxable_base: 100, tax_amt: 18, total: 118 });
    const t = calcSalesInvoiceTotals(rows, 20);
    expect(t).toMatchObject({ sub_total: 120, tax_amount: 18, discount_amount: 20, grand_total: 118 });
  });
  it("B margin exclusive 120/100 - 20 => 0 tax", () => {
    const rows = calcSalesInvoiceLines([{ item: line(120), marginCostTotal: 100 }], "exclusive", 20);
    expect(rows[0]).toMatchObject({ taxable_base: 0, tax_amt: 0, total: 100 });
  });
  it("C / D discount 10", () => {
    expect(calcSalesInvoiceLines([{ item: line(120) }], "exclusive", 10)[0]).toMatchObject({ taxable_base: 110, tax_amt: 19.8 });
    expect(calcSalesInvoiceLines([{ item: line(120), marginCostTotal: 100 }], "exclusive", 10)[0])
      .toMatchObject({ taxable_base: 10, tax_amt: 1.8 });
  });
  it("E mixed invoice incl. zero-rated line", () => {
    const rows = calcSalesInvoiceLines(
      [{ item: line(120), marginCostTotal: 100 }, { item: line(120, 2) }, { item: line(60, 1, 0) }],
      "exclusive",
      42,
    );
    expect(rows.map((r) => r.header_discount_amt)).toEqual([12, 24, 6]);
    expect(rows.map((r) => r.taxable_base)).toEqual([8, 216, 54]);
    const t = calcSalesInvoiceTotals(rows, 42);
    expect(t.tax_amount).toBe(40.32);
    expect(t.grand_total).toBe(418.32);
    expect(t.grand_total).toBeCloseTo(t.sub_total - t.discount_amount + t.tax_amount, 4);
  });
  it("F inclusive normal 118 - 18", () => {
    const r = calcSalesInvoiceLines([{ item: line(118) }], "inclusive", 18)[0];
    expect(r.total).toBe(100);
    expect(r.taxable_base).toBeCloseTo(84.7458, 4);
    expect(r.tax_amt).toBeCloseTo(15.2542, 4);
  });
  it("G inclusive margin 130/100 - 12", () => {
    const r = calcSalesInvoiceLines([{ item: line(130), marginCostTotal: 100 }], "inclusive", 12)[0];
    expect(r.total).toBe(118);
    expect(r.taxable_base).toBeCloseTo(15.2542, 4);
    expect(r.tax_amt).toBeCloseTo(2.7458, 4);
  });
  it("H discount larger than margin => 0, never negative", () => {
    const r = calcSalesInvoiceLines([{ item: line(120), marginCostTotal: 100 }], "exclusive", 50)[0];
    expect(r).toMatchObject({ taxable_base: 0, tax_amt: 0, total: 70 });
  });
  it("no discount => identical to calcTaxLine", () => {
    const item = line(120, 3, 18, 10);
    expect(calcSalesTaxLine(item, "exclusive")).toMatchObject(calcTaxLine(item, "exclusive"));
    expect(calcSalesInvoiceLines([{ item }], "exclusive", 0)[0]).toMatchObject(calcTaxLine(item, "exclusive"));
  });
});

describe("round2 (currency payable, mirrors backend money2)", () => {
  it("half-up on the 4dp value, not binary float", async () => {
    const { round2 } = await import("./taxCalculation");
    expect(round2(119.175)).toBe(119.18);
    expect(round2(208.9941)).toBe(208.99);
    expect(round2(4.4995)).toBe(4.5);
    expect(round2(100)).toBe(100);
    expect(round2(-2.925)).toBe(-2.93);
  });
  it("invoice totals grand is currency-rounded", () => {
    const rows = calcSalesInvoiceLines([{ item: line(116.25), marginCostTotal: 100 }], "exclusive", 0);
    expect(rows[0].tax_amt).toBe(2.925);
    expect(calcSalesInvoiceTotals(rows).grand_total).toBe(119.18);
  });
});
