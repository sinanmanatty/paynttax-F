// Every built-in thermal layout and a designer layout print a Gulf VAT invoice in full, whatever the display toggles.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

vi.mock("../../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({
    settings: new Proxy({} as Record<string, unknown>, {
      get: (_t, key: string) => (key === "thermalReceiptWidth" ? "80mm" : key === "thermalFontSize" ? "normal"
        : key === "hideThermalHeader"),   // header hidden, every "show" toggle off
    }),
  }),
}));
import ThermalReceiptPreview from "./ThermalReceiptPreview";
import { THERMAL_VARIANTS } from "./thermalVariants";

const THERMAL_LAYOUTS = Object.keys(THERMAL_VARIANTS);

afterEach(cleanup);
const data = {
  companyName: "Al Bait", trn: "310122393500003", country: "generic", currencySymbol: "SAR", documentTitle: "Invoice",
  invoiceNo: "INV-1", invoiceDate: "2026-12-28", taxDocument: { country: "Saudi Arabia", issuedAt: "2026-12-28T10:00:00Z", status: "posted" },
  items: [{ name: "Mandi", nameLocal: "مندي", description: "", qty: 1, price: 100, tax: 15, total: 115 }],
  subtotal: 100, taxAmount: 15, discount: 0, total: 115,
};

describe("Gulf VAT receipt", () => {
  it.each(THERMAL_LAYOUTS)("%s", (name) => {
    const { container } = render(<ThermalReceiptPreview printData={data} builtInTemplate={name} />);
    const text = container.textContent ?? "";
    for (const part of ["فاتورة ضريبية مبسطة", "Al Bait", "310122393500003", "ضريبة القيمة المضافة", "15.00", "115.00", "مندي"]) expect(text).toContain(part);
    expect(container.querySelectorAll('[data-thermal-part="zatca-qr"] svg')).toHaveLength(1);
  });
  it.each(THERMAL_LAYOUTS)("%s: other countries keep their receipt", (name) => {
    const { container } = render(<ThermalReceiptPreview printData={{ ...data, taxDocument: { ...data.taxDocument, country: "India" } }} builtInTemplate={name} />);
    expect(container.textContent).not.toMatch(/ضريبية/);
    expect(container.querySelector('[data-thermal-part="zatca-qr"]')).toBeNull();
  });
  it("a shop's own layout gets what it leaves out", () => {
    const template = { widthCm: 8, elements: [{ id: "a", type: "text", label: "Hello", text: "Hello", x: 0, y: 0 }] };
    const { container } = render(<ThermalReceiptPreview printData={data} customTemplate={template as never} />);
    for (const part of ["فاتورة ضريبية مبسطة", "310122393500003", "ضريبة القيمة المضافة", "15.00"]) expect(container.textContent).toContain(part);
    expect(container.querySelectorAll("svg")).toHaveLength(1);
  });
});
