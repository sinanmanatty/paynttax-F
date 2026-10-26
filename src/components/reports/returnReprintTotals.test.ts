// Return reprints show the SAVED amounts. The report's Net Amount is already
// net of discount, so nothing may subtract the discount a second time.
import { describe, expect, it } from "vitest";


import { buildInvoicePrintData } from "./ReportListPage";

const row = (extra = {}) => ({
  salesReturnNo: "SR-9",
  salesReturnDate: "2026-10-02",
  invoiceNo: "INV-1",
  invoiceDate: "2026-09-29",
  status: "posted",
  netValue: "85.00",
  taxAmount: "4.25",
  info: [
    { label: "Gross Amount", value: "100.00 AED" },
    { label: "Discount", value: "15.00 AED" },
    { label: "Net Amount", value: "89.25 AED" },
  ],
  details: [{ itemName: "A", qty: 1, rate: 100, tax: 5, netAmount: "85.00" }],
  ...extra,
});

describe("return print totals use saved amounts", () => {
  it.each(["sales_return", "purchase_return"])("%s: subtotal=gross, discount=saved, total=saved net (no second subtraction)", async (type) => {
    const d: any = await buildInvoicePrintData(row(), type);
    expect(d.subtotal).toBe(100);
    expect(d.discount).toBe(15);
    expect(d.taxAmount).toBe(4.25);
    expect(d.total).toBe(89.25); // not 74.25
    expect(d.subtotal - d.discount + d.taxAmount).toBeCloseTo(d.total, 2);
  });

  it("line totals are the saved net line amounts", async () => {
    const d: any = await buildInvoicePrintData(row(), "sales_return");
    expect(d.items[0].total).toBe(85);
  });
});
