// Sales Report reprint: Subtotal - Discount + Tax + Adjustment must equal the saved Net Amount, the discount is
// deducted exactly once (Net Value is already after discount) and POS Additional Charges are not lost.
import { describe, expect, it } from "vitest";

import { buildInvoicePrintData } from "./ReportListPage";

const row = (info: Record<string, string>, extra = {}) => ({
  invoiceNo: "INV-1",
  invoiceDate: "2026-11-05",
  netValue: 162,
  taxAmount: 17.6,
  netAmount: 180.0,
  info: Object.entries(info).map(([label, value]) => ({ label, value })),
  details: [{ itemName: "A", quantity: "1 Nos", rate: "100", tax: "10%", netAmount: "100" }],
  ...extra,
});

const foots = (d: any) => d.subtotal - d.discount + d.taxAmount + (d.adjustment ?? 0);

describe("sales report print totals", () => {
  it("adds charges back, discounts once, carries signed round off", async () => {
    const d: any = await buildInvoicePrintData(
      row({ Discount: "38.00 INR", "Additional Charges": "10.00 INR", "Round Off": "-0.40 INR" },
        { netValue: 162, taxAmount: 17.6, netAmount: 189.2 }),
      "invoice",
    );
    expect(d.subtotal).toBeCloseTo(210, 2);          // 162 + 10 + 38
    expect(d.discount).toBeCloseTo(38, 2);
    expect(d.adjustment).toBeCloseTo(-0.4, 2);
    expect(d.total).toBeCloseTo(189.2, 2);
    expect(foots(d)).toBeCloseTo(d.total, 1);
  });

  it("adds fees collected for others back: they are on the bill, though they are no sales", async () => {
    const d: any = await buildInvoicePrintData(
      row({ Discount: "0.00 INR", "Additional Charges": "10.00 INR", "Collected Fees": "7.00 INR", "Round Off": "0.00 INR" },
        { netValue: 100, taxAmount: 5.5, netAmount: 122.5 }),
      "invoice",
    );
    expect(d.subtotal).toBe(117);
    expect(foots(d)).toBe(d.total);
  });

  it("positive round off, no charges", async () => {
    const d: any = await buildInvoicePrintData(
      row({ Discount: "0.00 INR", "Additional Charges": "0.00 INR", "Round Off": "0.40 INR" },
        { netValue: 100, taxAmount: 10, netAmount: 110.4 }),
      "invoice",
    );
    expect(d.adjustment).toBeCloseTo(0.4, 2);
    expect(foots(d)).toBeCloseTo(d.total, 1);
  });

  it("zero round off adds no adjustment; other document types unchanged", async () => {
    const base = row({ Discount: "5.00 INR", "Additional Charges": "3.00 INR", "Round Off": "0.00 INR" });
    const inv: any = await buildInvoicePrintData(base, "invoice");
    expect(inv.adjustment).toBeUndefined();
    const ret: any = await buildInvoicePrintData(base, "sales_return");
    expect(ret.subtotal).toBe(162);                  // netValue only, as before
    expect(ret.adjustment).toBeUndefined();
  });
});
