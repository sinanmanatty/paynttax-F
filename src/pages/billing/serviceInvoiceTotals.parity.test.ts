// Frontend totals for a Service Invoice must equal what the verified backend
// stores. The expected numbers below were produced by the SI-1 backend
// (create_service_invoice over the real posting engine, throwaway PostgreSQL):
// 3 lines, header discount 25.00 applied BEFORE tax, both tax modes.
import { describe, expect, it } from "vitest";
import { calcSalesInvoiceLines, calcSalesInvoiceTotals, round2 } from "../../utils/taxCalculation";

const lines = [
  { qty: 2, rate: 100, discount_pct: 10, tax_pct: 5 },
  { qty: 3, rate: 33.33, discount_pct: 0, tax_pct: 18 },
  { qty: 1, rate: 47.5, discount_pct: 0, tax_pct: 0 },
];

const run = (mode: "exclusive" | "inclusive", discount: number) => {
  const rows = calcSalesInvoiceLines(lines.map((item) => ({ item })), mode, discount);
  return { rows, totals: calcSalesInvoiceTotals(rows, discount, 0) };
};

describe("invoice-level discount reduces the taxable amount before tax (backend parity)", () => {
  it("exclusive", () => {
    const { rows, totals } = run("exclusive", 25);
    expect(rows.map((r) => [r.amount, r.discount_amt, r.tax_amt, r.total])).toEqual([
      [200, 20, 8.313, 174.5721], [99.99, 0, 16.6242, 108.9811], [47.5, 0, 0, 43.874],
    ]);
    expect(totals.sub_total).toBe(327.49);
    expect(totals.tax_amount).toBe(24.9372);
    expect(totals.grand_total).toBe(327.43);
  });

  it("inclusive", () => {
    const { rows, totals } = run("inclusive", 25);
    expect(rows.map((r) => [r.amount, r.discount_amt, r.tax_amt, r.total])).toEqual([
      [200, 20, 7.9171, 166.2591], [99.99, 0, 14.0883, 92.3569], [47.5, 0, 0, 43.874],
    ]);
    expect(totals.sub_total).toBe(305.4846);
    expect(totals.tax_amount).toBe(22.0054);
    expect(totals.grand_total).toBe(302.49);
  });

  it("is NOT the old after-tax discount (grand = items total - discount)", () => {
    const noDiscount = run("exclusive", 0).totals.grand_total;
    expect(round2(noDiscount - 25)).not.toBe(327.43);   // old SummaryCard maths would give this instead
  });
});
