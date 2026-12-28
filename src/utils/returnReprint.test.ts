import { describe, expect, it } from "vitest";
import { currencyFromInfoValue, returnReprintFields } from "./returnReprint";

const salesRow = {
  salesReturnNo: "SR-0007",
  salesReturnDate: "2026-10-02",
  invoiceNo: "INV-0064",
  invoiceDate: "2026-09-29",
  status: "posted",
  info: [
    { label: "Gross Amount", value: "100.00 AED" },
    { label: "Net Amount", value: "99.00 AED" },
  ],
};

describe("returnReprintFields", () => {
  it("uses the return's own number/date and keeps the original invoice as reference", () => {
    const out = returnReprintFields(salesRow, "sales_return");
    expect(out).toMatchObject({
      invoiceNo: "SR-0007",
      invoiceDate: "2026-10-02",
      dueDate: "2026-10-02",
      numberLabel: "Return No",
      referenceLabel: "Original Invoice",
      referenceNo: "INV-0064",
      referenceDate: "2026-09-29",
    });
  });

  it("takes currency and gross from the saved record, not the tenant", () => {
    const out = returnReprintFields(salesRow, "sales_return") as Record<string, unknown>;
    expect(out.currencySymbol).toBe("AED");
    expect(out.subtotal).toBe(100);
  });

  it("the subtotal of a sales return holds the charges and fees paid back, which the report shows beside the goods", () => {
    const info = [...salesRow.info, { label: "Additional Charges", value: "5.00 AED" }, { label: "Collected Fees", value: "7.50 AED" }];
    expect((returnReprintFields({ ...salesRow, info }, "sales_return") as Record<string, unknown>).subtotal).toBe(112.5);
    expect((returnReprintFields({ ...salesRow, info }, "purchase_return") as Record<string, unknown>).subtotal).toBe(100);
  });

  it("purchase return uses purchase wording and its own number", () => {
    const out = returnReprintFields(
      { purchaseReturnNo: "PRTN-3", purchaseReturnDate: "2026-10-05", invoiceNo: "PINV-0011", invoiceDate: "2026-09-18", info: [] },
      "purchase_return",
    );
    expect(out).toMatchObject({ invoiceNo: "PRTN-3", invoiceDate: "2026-10-05", referenceLabel: "Original Purchase", referenceNo: "PINV-0011" });
  });

  it("drops placeholder '-' references instead of printing them", () => {
    const out = returnReprintFields({ salesReturnNo: "SR-1", invoiceNo: "-", invoiceDate: "-", info: [] }, "sales_return") as Record<string, unknown>;
    expect(out.referenceNo).toBeUndefined();
    expect(out.referenceDate).toBeUndefined();
  });

  it("flags a cancelled return and ignores non-return documents", () => {
    expect((returnReprintFields({ ...salesRow, status: "cancelled" }, "sales_return") as Record<string, unknown>).documentStatus).toBe("cancelled");
    expect(returnReprintFields(salesRow, "invoice")).toEqual({});
    expect(returnReprintFields(salesRow, "purchase")).toEqual({});
  });

  it("parses currency suffix", () => {
    expect(currencyFromInfoValue("12.50 INR")).toBe("INR");
    expect(currencyFromInfoValue("12.50")).toBeUndefined();
  });
});
