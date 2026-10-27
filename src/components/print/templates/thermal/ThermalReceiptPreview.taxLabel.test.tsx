// Custom thermal receipts: tax-total label comes from the document, the
// amount is printed as stored, and the saved template is never changed.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import ThermalReceiptPreview from "./ThermalReceiptPreview";

vi.mock("../../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({
    settings: new Proxy({}, { get: (_t, key: string) => (key === "thermalReceiptWidth" ? "80mm" : key === "thermalFontSize" ? "normal" : true) }),
  }),
}));

afterEach(cleanup);

const amountField = { id: "vat", type: "text" as const, label: "DETAILS.TAXAMOUNT", binding: "details.taxAmount", x: 4.6, y: 20, width: 3, align: "right" as const };
const legacyTemplate = () => ({
  widthCm: 8,
  heightCm: 28,
  elements: [{ id: "vat-label", type: "text" as const, label: "VAT (15%):", x: 0.25, y: 20, width: 2.5 }, amountField],
});
const doc = (items: Array<{ tax: number }>, taxAmount: number, country = "India") => ({
  invoiceNo: "INV-0064",
  country,
  currencySymbol: "INR",
  items: items.map((it, i) => ({ name: `Item ${i}`, description: "", qty: 1, price: 100, total: 100, ...it })),
  subtotal: 100 * items.length,
  taxAmount,
  total: 100 * items.length + taxAmount,
});

const renderWith = (template: ReturnType<typeof legacyTemplate>, data: ReturnType<typeof doc>) =>
  render(<ThermalReceiptPreview printData={data as never} customTemplate={template as never} />).container.textContent || "";

describe("custom thermal tax label", () => {
  it("existing saved template: generated VAT (15%) placeholder prints the document's real tax (INV-0064, 18%)", () => {
    const template = legacyTemplate();
    const before = JSON.stringify(template);
    const text = renderWith(template, doc([{ tax: 18 }], 18));
    expect(text).toContain("GST (18%):");
    expect(text).not.toContain("15%");
    expect(text).toContain("18.00");
    expect(JSON.stringify(template)).toBe(before); // template object not mutated
  });

  it("multiple rates: name only, amount unchanged", () => {
    const text = renderWith(legacyTemplate(), doc([{ tax: 5 }, { tax: 18 }], 23));
    expect(text).toContain("GST:");
    expect(text).not.toMatch(/GST \(\d/);
    expect(text).toContain("23.00");
  });

  it("zero tax: name only and a zero amount, nothing recalculated", () => {
    const text = renderWith(legacyTemplate(), doc([{ tax: 0 }], 0, "UAE"));
    expect(text).toContain("VAT:");
    expect(text).not.toContain("15%");
  });

  it("prints the stored tax amount even if it differs from rate x subtotal", () => {
    const text = renderWith(legacyTemplate(), doc([{ tax: 18 }], 17.95));
    expect(text).toContain("17.95");
    expect(text).not.toContain("18.00");
  });

  it("user-customized label text is printed exactly as authored", () => {
    const template = legacyTemplate();
    template.elements[0] = { ...template.elements[0], label: "Tax incl. (15%):" };
    const text = renderWith(template, doc([{ tax: 18 }], 18));
    expect(text).toContain("Tax incl. (15%):");
    expect(text).not.toContain("GST (18%)");
  });

  it("new templates use the bound field", () => {
    const template = legacyTemplate();
    template.elements[0] = { id: "vat-label", type: "text", label: "DETAILS.TAXLABEL", binding: "details.taxLabel", x: 0.25, y: 20, width: 2.5 } as never;
    expect(renderWith(template, doc([{ tax: 5 }], 5, "UAE"))).toContain("VAT (5%):");
  });
});
