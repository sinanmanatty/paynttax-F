import { describe, expect, it } from "vitest";
import { printDay } from "./printCompanyProfile";

describe("printDay", () => {
  it("prints a saved timestamp as its calendar day", () => {
    expect(printDay("2026-12-09T00:00:00Z")).toBe("2026-12-09");
    expect(printDay("2026-12-09T23:30:00")).toBe("2026-12-09");
  });
  it("leaves a plain day and an empty value alone", () => {
    expect(printDay("2026-12-09")).toBe("2026-12-09");
    expect(printDay(undefined)).toBe("");
  });
});

import { savedInvoicePrintFields } from "../pages/billing/invoiceEditSafety";

describe("savedInvoicePrintFields date", () => {
  it("prints a plain day, not the raw API timestamp", () => {
    const fields = savedInvoicePrintFields({
      invoice_no: "INV-1", invoice_date: "2026-12-09T00:00:00Z", items: [],
    } as any);
    expect(fields.invoiceDate).toBe("2026-12-09");
  });
});
