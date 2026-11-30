// Built-in thermal layout for a saved Service Invoice (thermalShowAll): every
// row prints whatever the tenant's display toggles say, so the printed totals
// reconcile. Receipts without the flag print exactly as before.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import type { InvoiceTemplateProps } from "../invoice/invoiceTemplateTypes";

let toggles: Record<string, unknown> = {};
vi.mock("../../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: toggles }),
}));

import ThermalReceiptPreview from "./ThermalReceiptPreview";

// Every optional row switched OFF: the worst case for a tenant's settings.
const allOff = {
  thermalReceiptWidth: "80mm", thermalFontSize: "normal", hideThermalHeader: false, hideThermalFooter: true,
  thermalHeaderText: "", thermalShowLogo: false, thermalShowTax: false, thermalShowCustomer: false,
  thermalShowCustomerPhone: false, thermalShowPaymode: false, thermalShowItemDescription: false,
  thermalShowDiscount: false, thermalShowQty: true, thermalShowRate: true, thermalShowQrCode: false,
};

beforeEach(() => { toggles = { ...allOff }; });
afterEach(cleanup);

// Same amounts as the verified A4 print of SRV-0002.
const service = (over: Partial<InvoiceTemplateProps> = {}): Partial<InvoiceTemplateProps> => ({
  companyName: "company1", companyAddress: "kannur", companyPhone: "1234567890", trn: "123",
  country: "India", currencySymbol: "INR", documentTitle: "Service Invoice",
  invoiceNo: "SRV-0002", invoiceDate: "2026-10-28", customerName: "Rahman Electronics",
  paymentMode: "MULTIPLE", payments: [{ mode: "CASH", amount: 1000 }, { mode: "CREDIT", amount: 3071 }],
  items: [
    { name: "AC Repair Service", description: "Quarterly AMC visit - 2 split ACs", qty: 2, price: 1500, tax: 18, total: 3140.49, discountAmount: 300 },
    { name: "AC Repair Service", description: "Gas top-up and coil cleaning", qty: 1, price: 800, tax: 18, total: 930.51 },
  ],
  subtotal: 3500, discount: 50, taxAmount: 621, total: 4071,
  thermalShowAll: true,
  extraDetailRows: [
    { label: "GSTIN", value: "32ABCDE1234F2Z4" }, { label: "Salesman", value: "Arjun Nair" },
    { label: "Credit Period", value: "30 days" }, { label: "Due Date", value: "2026-11-27" },
  ],
  taxBreakdown: [{ label: "CGST 9%", amount: 310.5 }, { label: "SGST 9%", amount: 310.5 }],
  ...over,
});

const renderText = (d: Partial<InvoiceTemplateProps>) => {
  const { container } = render(<ThermalReceiptPreview printData={d} />);
  return { container, text: container.textContent || "" };
};

describe("Service Invoice thermal (built-in layout)", () => {
  it("prints the document title once, as SERVICE INVOICE, and the company name once", () => {
    const { container, text } = renderText(service());
    const title = [...container.querySelectorAll("h3")].find((h) => h.textContent === "Service Invoice");
    expect(title?.className).toContain("uppercase");
    expect(text).not.toContain("SIMPLIFIED TAX INVOICE");
    expect(text.split("company1").length - 1).toBe(1);
    expect(text).toContain("GSTIN: 123");
  });

  it("prints the company header even when the tenant hides the thermal header", () => {
    toggles = { ...allOff, hideThermalHeader: true };
    const { text } = renderText(service());
    expect(text.split("company1").length - 1).toBe(1);
    expect(text).toContain("kannur");
    expect(text).toContain("GSTIN: 123");
  });

  it("prints scope of service and the line discount even with descriptions switched off", () => {
    const { text, container } = renderText(service());
    expect(text).toContain("Quarterly AMC visit - 2 split ACs");
    expect(text).toContain("Gas top-up and coil cleaning");
    expect(container.querySelector('[data-thermal-cell="line-discount"]')?.textContent).toBe("-300.00");
  });

  it("totals reconcile: gross 3,500 - discount 50 + GST 621 = 4,071, with the CGST/SGST split", () => {
    const { text } = renderText(service());
    for (const s of ["SUB TOTAL:3,500.00", "DISCOUNT:50.00", "GST:621.00",
      "CGST 9%:310.50", "SGST 9%:310.50", "GRAND TOTAL:INR 4,071.00"]) expect(text).toContain(s);
    expect(3500 - 50 + 621).toBe(4071);
  });

  it("prints payment splits, customer GSTIN, salesman, credit period and due date", () => {
    const { text } = renderText(service());
    for (const s of ["PAYMODE:", "MULTIPLE", "CASH:1,000.00", "CREDIT:3,071.00",
      "CUSTOMER:", "Rahman Electronics", "32ABCDE1234F2Z4", "SALESMAN:", "Arjun Nair",
      "CREDIT PERIOD:", "30 days", "DUE DATE:", "2026-11-27"]) expect(text).toContain(s);
  });

  it("has no fixed minimum height (no blank paper after the totals)", () => {
    const { container } = renderText(service());
    expect(container.innerHTML).not.toContain("min-h-[760px]");
  });

  it("blank optional rows are left out", () => {
    const { text } = renderText(service({
      extraDetailRows: [{ label: "Salesman", value: "" }, { label: "Due Date", value: "" }],
    }));
    expect(text).not.toContain("SALESMAN:");
    expect(text).not.toContain("DUE DATE:");
  });
});

describe("other receipts are unchanged (no thermalShowAll)", () => {
  it("the tenant's switched-off rows stay hidden", () => {
    const { container, text } = renderText(service({
      thermalShowAll: undefined, extraDetailRows: undefined, taxBreakdown: undefined, documentTitle: "Tax Invoice",
    }));
    for (const s of ["Quarterly AMC", "DISCOUNT:", "PAYMODE:", "CUSTOMER:", "SALESMAN:"]) expect(text).not.toContain(s);
    expect(container.innerHTML).not.toContain("min-h-[760px]");
    const title = [...container.querySelectorAll("h3")].find((h) => h.textContent === "Tax Invoice");
    expect(title?.className).not.toContain("uppercase");
    toggles = { ...allOff, hideThermalHeader: true };
    cleanup();
    expect(renderText(service({ thermalShowAll: undefined })).text).not.toContain("company1");
  });
});
