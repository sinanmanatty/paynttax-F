// Thermal header / title rules: real receipts never show designer placeholder
// tokens, the company name prints once, and a missing documentTitle never
// falls back to a legal tax-invoice heading.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import type { InvoiceTemplateProps } from "../invoice/invoiceTemplateTypes";

const overrides = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));

vi.mock("../../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({
    settings: new Proxy(
      {
        thermalReceiptWidth: "80mm",
        thermalFontSize: "normal",
        hideThermalHeader: false,
        hideThermalFooter: false,
        thermalHeaderText: "",
        thermalFooterText: "Thank you",
        ...overrides.current,
      },
      {
        get: (target, key: string) =>
          key in target ? (target as Record<string, unknown>)[key] : true,
      },
    ),
  }),
}));

import ThermalReceiptPreview from "./ThermalReceiptPreview";

beforeEach(() => {
  overrides.current = {};
});
afterEach(cleanup);

const full: Partial<InvoiceTemplateProps> = {
  companyName: "Acme Traders",
  companyAddress: "1 Main St",
  companyPhone: "0123456789",
  trn: "29ABCDE1234F1Z5",
  country: "India",
  documentTitle: "Purchase Invoice",
  invoiceNo: "PINV-0090",
  invoiceDate: "2026-10-01",
  customerName: "Supplier Co",
  items: [],
  subtotal: 3000,
  taxAmount: 0,
  discount: 0,
  total: 3000,
};

const count = (text: string, needle: string) => text.split(needle).length - 1;

describe("ThermalReceiptPreview company identity", () => {
  it("renders configured company identity", () => {
    const { container } = render(<ThermalReceiptPreview printData={full} />);
    const t = container.textContent || "";
    expect(t).toContain("Acme Traders");
    expect(t).toContain("1 Main St");
    expect(t).toContain("0123456789");
    expect(t).toContain("29ABCDE1234F1Z5");
    expect(t).not.toContain("COMPANYDETAILS");
  });

  it("omits missing company fields on a real receipt (no placeholder tokens)", () => {
    const { container } = render(
      <ThermalReceiptPreview
        printData={{
          ...full,
          companyName: "",
          companyAddress: "",
          companyPhone: "",
          trn: "",
        }}
      />,
    );
    expect(container.textContent).not.toContain("COMPANYDETAILS");
  });

  it("keeps designer placeholders when there is no print data (preview)", () => {
    const { container } = render(<ThermalReceiptPreview />);
    const t = container.textContent || "";
    expect(t).toContain("COMPANYDETAILS.COMPANYNAME");
    expect(t).toContain("COMPANYDETAILS.ADDRESS");
    expect(t).toContain("COMPANYDETAILS.PHONENO");
    expect(t).toContain("COMPANYDETAILS.TAXNO");
    expect(t).toContain("SIMPLIFIED TAX INVOICE");
  });

  it("respects hideThermalHeader", () => {
    overrides.current = { hideThermalHeader: true };
    const { container } = render(<ThermalReceiptPreview printData={full} />);
    const t = container.textContent || "";
    expect(t).not.toContain("Acme Traders");
    expect(t).not.toContain("1 Main St");
    expect(t).not.toContain("COMPANYDETAILS");
    expect(t).toContain("PINV-0090");
  });
});

describe("ThermalReceiptPreview duplicate header text", () => {
  it("prints the company name once when no custom header text is set", () => {
    const { container } = render(<ThermalReceiptPreview printData={full} />);
    expect(count(container.textContent || "", "Acme Traders")).toBe(1);
  });

  it("suppresses custom header text equal to the company name", () => {
    overrides.current = { thermalHeaderText: "  acme traders " };
    const { container } = render(<ThermalReceiptPreview printData={full} />);
    expect(count((container.textContent || "").toLowerCase(), "acme traders")).toBe(1);
  });

  it("shows meaningfully different custom header text as a subtitle", () => {
    overrides.current = { thermalHeaderText: "Wholesale Division" };
    const { container } = render(<ThermalReceiptPreview printData={full} />);
    const t = container.textContent || "";
    expect(t).toContain("Acme Traders");
    expect(t).toContain("Wholesale Division");
  });
});

describe("ThermalReceiptPreview document title", () => {
  it("keeps the snapshot title", () => {
    const { container } = render(<ThermalReceiptPreview printData={full} />);
    expect(container.textContent).toContain("Purchase Invoice");
    expect(container.textContent).not.toContain("SIMPLIFIED TAX INVOICE");
  });

  it("does not default a real print without a title to a tax invoice", () => {
    const { container } = render(
      <ThermalReceiptPreview printData={{ ...full, documentTitle: undefined }} />,
    );
    expect(container.textContent).not.toContain("TAX INVOICE");
  });
});
