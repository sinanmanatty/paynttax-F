// ACC-06G: Purchase / Purchase Return reprint must foot to the saved Net Amount: the discount is deducted once
// (Net Value is already after discount) and the signed Adjustment / Round Off is not dropped.
import { describe, expect, it } from "vitest";

import { buildInvoicePrintData } from "./ReportListPage";

const row = (info: Record<string, string>, extra = {}) => ({
  invoiceNo: "SUP-1",
  invoiceDate: "2026-11-05",
  netValue: 90,
  taxAmount: 16.2,
  netAmount: 105.7,
  info: Object.entries(info).map(([label, value]) => ({ label, value })),
  details: [{ itemName: "A", quantity: "1 Nos", rate: "100", tax: "18%", netAmount: "118" }],
  ...extra,
});

const foots = (d: any) => d.subtotal - d.discount + d.taxAmount + (d.adjustment ?? 0);

describe("purchase / purchase return print totals", () => {
  it("purchase: discount once, signed adjustment carried", async () => {
    const d: any = await buildInvoicePrintData(
      row({ "Discount Amount": "10.00 INR", Adjustment: "-0.50 INR" }),
      "purchase",
    );
    expect(d.subtotal).toBeCloseTo(100, 2); // 90 + 10, not 90
    expect(d.discount).toBeCloseTo(10, 2);
    expect(d.adjustment).toBeCloseTo(-0.5, 2);
    expect(foots(d)).toBeCloseTo(d.total, 1);
    expect(d.total).toBeCloseTo(105.7, 2);
  });

  it("purchase return: wins over the Gross override, carries Round Off", async () => {
    const d: any = await buildInvoicePrintData(
      row({ "Gross Amount": "100.00 INR", Discount: "10.00 INR", "Round Off": "0.50 INR" }, { netAmount: 106.7, purchaseReturnNo: "PRTN-1" }),
      "purchase_return",
    );
    expect(d.subtotal).toBeCloseTo(100, 2);
    expect(d.adjustment).toBeCloseTo(0.5, 2);
    expect(foots(d)).toBeCloseTo(d.total, 1);
  });

  it("zero adjustment adds none; sales return untouched", async () => {
    const p: any = await buildInvoicePrintData(row({ "Discount Amount": "0.00 INR", Adjustment: "0.00 INR" }), "purchase");
    expect(p.adjustment).toBeUndefined();
    const s: any = await buildInvoicePrintData(row({ "Gross Amount": "100.00 INR", Discount: "10.00 INR" }), "sales_return");
    expect(s.subtotal).toBe(100);
    expect(s.adjustment).toBeUndefined();
  });
});
