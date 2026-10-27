// Thermal footer follows the document type; Retail / Restaurant POS (invoice)
// keep the tenant's configured footer.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import type { InvoiceTemplateProps } from "../invoice/invoiceTemplateTypes";
import { withDocumentFields } from "../../../../utils/printDocumentFields";

const ui = vi.hoisted(() => ({ hideFooter: false }));

vi.mock("../../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({
    settings: new Proxy(
      {
        thermalReceiptWidth: "80mm",
        thermalFontSize: "normal",
        hideThermalHeader: false,
        hideThermalFooter: ui.hideFooter,
        thermalHeaderText: "",
        thermalFooterText: "Thank you, visit again",
      },
      { get: (t, k: string) => (k in t ? (t as Record<string, unknown>)[k] : true) },
    ),
  }),
}));

import ThermalReceiptPreview from "./ThermalReceiptPreview";

afterEach(() => {
  cleanup();
  ui.hideFooter = false;
});

const data = (printType: string, over: Partial<InvoiceTemplateProps> = {}) =>
  withDocumentFields(printType, {
    companyName: "Acme",
    currencySymbol: "INR",
    country: "India",
    documentTitle: "Doc",
    invoiceNo: "N-1",
    items: [],
    subtotal: 100,
    taxAmount: 0,
    discount: 0,
    total: 100,
    terms: "",
    ...over,
  } as Partial<InvoiceTemplateProps>);

const text = (printType: string, over: Partial<InvoiceTemplateProps> = {}) =>
  (render(<ThermalReceiptPreview printData={data(printType, over)} />).container.textContent || "").toUpperCase();

describe("thermal footer by document type", () => {
  it("sales / POS invoice keeps the configured footer", () => {
    expect(text("invoice")).toContain("THANK YOU, VISIT AGAIN");
  });

  it("purchase prints no retail thank-you", () => {
    expect(text("purchase", { partyLabel: "Supplier" })).not.toContain("THANK YOU");
  });

  it("quotation shows its saved terms, not the retail message", () => {
    const t = text("quotation", { terms: "Valid for 15 days" });
    expect(t).toContain("VALID FOR 15 DAYS");
    expect(t).not.toContain("THANK YOU");
  });

  it("hideThermalFooter still hides every footer", () => {
    ui.hideFooter = true;
    expect(text("invoice")).not.toContain("THANK YOU");
    cleanup();
    expect(text("quotation", { terms: "Valid for 15 days" })).not.toContain("VALID FOR");
  });

  it("template preview (no print data) keeps the configured footer", () => {
    const t = (render(<ThermalReceiptPreview />).container.textContent || "").toUpperCase();
    expect(t).toContain("THANK YOU, VISIT AGAIN");
  });
});
