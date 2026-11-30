// Thermal financial summary: one prominent total when nothing but the total
// exists, the full persisted breakdown otherwise.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import type { InvoiceTemplateProps } from "../invoice/invoiceTemplateTypes";

vi.mock("../../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({
    settings: new Proxy(
      { thermalReceiptWidth: "80mm", thermalFontSize: "normal", hideThermalHeader: false, hideThermalFooter: true, thermalHeaderText: "" },
      { get: (t, k: string) => (k in t ? (t as Record<string, unknown>)[k] : true) },
    ),
  }),
}));

import ThermalReceiptPreview from "./ThermalReceiptPreview";

afterEach(cleanup);

const data = (over: Partial<InvoiceTemplateProps> = {}): Partial<InvoiceTemplateProps> => ({
  companyName: "Acme",
  currencySymbol: "INR",
  country: "India",
  documentTitle: "Purchase Invoice",
  invoiceNo: "PINV-0090",
  items: [],
  subtotal: 3000,
  taxAmount: 0,
  discount: 0,
  total: 3000,
  ...over,
});

const text = (d: Partial<InvoiceTemplateProps>) => render(<ThermalReceiptPreview printData={d} />).container.textContent || "";

describe("thermal summary", () => {
  it("no breakdown: a single TOTAL row, no Gross/Net duplicate", () => {
    const t = text(data());
    expect(t).toContain("TOTAL:");
    expect(t).toContain("INR 3,000.00");
    expect(t.split("INR 3,000.00").length - 1).toBe(1);
    expect(t).not.toContain("SUB TOTAL");
    expect(t).not.toContain("NET AMOUNT");
  });

  it("uses the document label for the single total", () => {
    const t = text(data({ totalLabel: "Total Return Amount" }));
    expect(t).toContain("TOTAL RETURN AMOUNT:");
    expect(t).not.toContain("NET AMOUNT");
  });

  it("tax present: keeps the full breakdown", () => {
    const t = text(data({ subtotal: 3000, taxAmount: 145, total: 3145 }));
    expect(t).toContain("SUB TOTAL:");
    expect(t).toContain("GST:145.00");
    expect(t).toContain("GRAND TOTAL:");
    expect(t).toContain("INR 3,145.00");
  });

  it("discount present: keeps the breakdown", () => {
    const t = text(data({ discount: 100, total: 2900 }));
    expect(t).toContain("DISCOUNT:");
    expect(t).toContain("DISCOUNT:100.00");
    expect(t).toContain("INR 2,900.00");
  });

  it("positive adjustment is shown and the breakdown kept", () => {
    const t = text(data({ adjustment: 0.4, total: 3000.4 }));
    expect(t).toContain("ROUND OFF:0.40");
    expect(t).toContain("GRAND TOTAL:");
  });

  it("negative adjustment is shown with its sign", () => {
    const t = text(data({ adjustment: -0.6, total: 2999.4 }));
    expect(t).toContain("ROUND OFF:-0.60");
  });

  it("zero adjustment prints nothing extra", () => {
    const t = text(data({ adjustment: 0 }));
    expect(t).not.toContain("ADJUSTMENT");
    expect(t).not.toContain("ROUND OFF");
    expect(t).toContain("TOTAL:");
  });

  it("an unexplained subtotal/total difference never collapses", () => {
    const t = text(data({ subtotal: 3000, total: 3000.5 }));
    expect(t).toContain("SUB TOTAL:");
    expect(t).toContain("GRAND TOTAL:");
  });

  it("an adjustment of one unit or more is not called round off", () => {
    const t = text(data({ adjustment: -5, total: 2995 }));
    expect(t).toContain("ADJUSTMENT:-5.00");
    expect(t).not.toContain("ROUND OFF");
  });

  it("combined discount + tax + adjustment keeps every row and the persisted total", () => {
    const t = text(data({ subtotal: 3000, discount: 100, taxAmount: 145, adjustment: -0.5, total: 3044.5 }));
    for (const l of ["SUB TOTAL:", "DISCOUNT:", "ROUND OFF:", "GRAND TOTAL:"]) expect(t).toContain(l);
    expect(t).toContain("INR 3,044.50");
  });

  it("designer preview (no print data) keeps the full layout", () => {
    const t = render(<ThermalReceiptPreview />).container.textContent || "";
    expect(t).toContain("SUB TOTAL:");
    expect(t).toContain("GRAND TOTAL:");
  });

  it("grandTotalLabel (purchase): GRAND TOTAL with a breakdown, TOTAL without", () => {
    const withTax = text(data({ grandTotalLabel: true, taxAmount: 145, total: 3145 }));
    expect(withTax).toContain("GRAND TOTAL:");
    expect(withTax).not.toContain("NET AMOUNT");
    const flat = text(data({ grandTotalLabel: true }));
    expect(flat).toContain("TOTAL:");
    expect(flat).not.toContain("GRAND TOTAL");
  });

  it("without grandTotalLabel (POS / sales invoice) the breakdown also reads GRAND TOTAL", () => {
    const t = text(data({ taxAmount: 145, total: 3145 }));
    expect(t).toContain("GRAND TOTAL:");
    expect(t).not.toContain("NET AMOUNT");
  });
});
