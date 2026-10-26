// Task 3: designer previews render through the real thermal / dot matrix
// renderers with sample data, so fields show values instead of raw keys.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

vi.mock("../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({
    settings: new Proxy(
      { thermalReceiptWidth: "80mm", thermalFontSize: "normal" },
      { get: (t, k: string) => (k in t ? (t as Record<string, unknown>)[k] : true) },
    ),
  }),
}));

import ThermalReceiptPreview from "./thermal/ThermalReceiptPreview";
import DotMatrixPrintPreview from "./dotMatrix/DotMatrixPrintPreview";
import { buildSamplePrintDocument } from "../../../utils/printSampleData";

afterEach(cleanup);

const sample = buildSamplePrintDocument({ currencySymbol: "INR" });

describe("sample document", () => {
  it("is internally consistent and clearly marked as sample", () => {
    expect(sample.invoiceNo).toMatch(/^SAMPLE-/);
    const lines = sample.items.reduce((s, i) => s + i.qty * i.price, 0);
    expect(lines).toBe(sample.subtotal);
    expect(sample.subtotal - sample.discount + sample.taxAmount).toBe(sample.total);
    sample.items.forEach((i) => expect(i.total).toBe(i.qty * i.price));
  });
  it("uses real company profile values when present", () => {
    const d = buildSamplePrintDocument({
      companyName: "Real Co", companyAddress: "Real St", companyPhone: "9", trn: "T9", currencySymbol: "AED", country: "AE",
    });
    expect([d.companyName, d.companyAddress, d.companyPhone, d.trn, d.currencySymbol]).toEqual(["Real Co", "Real St", "9", "T9", "AED"]);
  });
});

describe("thermal designer preview binding", () => {
  const template = {
    name: "t", widthCm: 8, heightCm: 20,
    elements: [
      { id: "n", type: "text" as const, label: "COMPANYDETAILS.COMPANYNAME", binding: "companyDetails.companyName", x: 0, y: 0 },
      { id: "i", type: "text" as const, label: "DETAILS.INVOICENO", binding: "details.invoiceNo", x: 0, y: 1 },
      { id: "c", type: "text" as const, label: "DETAILS.CUSTOMERNAME", binding: "details.customerName", x: 0, y: 2 },
      { id: "g", type: "text" as const, label: "DETAILS.GROSSAMOUNT", binding: "details.grossAmount", x: 0, y: 3 },
      { id: "t", type: "text" as const, label: "DETAILS.TAXAMOUNT", binding: "details.taxAmount", x: 0, y: 4 },
      { id: "a", type: "text" as const, label: "DETAILS.NETAMOUNT", binding: "details.netAmount", x: 0, y: 5 },
      { id: "tbl", type: "table" as const, label: "ITEMS", x: 0, y: 6, columns: [
        { id: "d", header: "Item", binding: "description", offsetX: 0, width: 4 },
        { id: "q", header: "Qty", binding: "qty", offsetX: 4, width: 1 },
        { id: "n2", header: "Amt", binding: "netAmount", offsetX: 5, width: 2 },
      ] },
    ],
  };

  it("shows company, document, tax and totals values - not raw keys", () => {
    const { container } = render(<ThermalReceiptPreview printData={sample} customTemplate={template} />);
    const text = container.textContent || "";
    expect(text).toContain("Sample Company");
    expect(text).toContain("SAMPLE-0001");
    expect(text).toContain("Sample Customer");
    expect(text).toContain("INR 450.00");
    expect(text).toContain("INR 81.00");
    expect(text).toContain("INR 531.00");
    expect(text).toContain("Sample Item A");
    expect(text).not.toContain("COMPANYDETAILS.COMPANYNAME");
    expect(text).not.toContain("DETAILS.NETAMOUNT");
  });

  it("real saved-document data replaces sample data on a real print", () => {
    const real = { ...sample, companyName: "Acme", invoiceNo: "INV-0064", customerName: "Cash Sale", total: 354 };
    const { container } = render(<ThermalReceiptPreview printData={real} customTemplate={template} />);
    const text = container.textContent || "";
    expect(text).toContain("INV-0064");
    expect(text).toContain("Cash Sale");
    expect(text).toContain("INR 354.00");
    expect(text).not.toContain("SAMPLE-0001");
  });
});

describe("dot matrix designer preview binding", () => {
  const custom = {
    pageSettings: { paperWidth: 24, paperHeight: 28 },
    designerFields: [
      { id: "customer", label: "CUSTOMER NAME", x: 1, y: 1, width: 100 },
      { id: "invoice", label: "INVOICE NO", x: 1, y: 5, width: 100 },
      { id: "date", label: "DATE", x: 1, y: 9, width: 100 },
      { id: "description", label: "DESCRIPTION", x: 1, y: 20, width: 200 },
      { id: "amount", label: "AMOUNT", x: 60, y: 20, width: 80, align: "right" as const },
      { id: "sub-total", label: "SUB TOTAL", x: 60, y: 70, width: 80 },
      { id: "grand-total", label: "GRAND TOTAL", x: 60, y: 80, width: 80 },
      { id: "company-name", label: "COMPANY NAME", x: 1, y: 90, width: 100 },
    ],
  };
  it("binds fields, item repeater and totals to sample values", () => {
    const { container } = render(<DotMatrixPrintPreview printData={sample} customTemplate={custom} />);
    const text = container.textContent || "";
    for (const v of ["Sample Customer", "SAMPLE-0001", "2026-01-15", "Sample Item A", "Sample Item B", "INR 200.00", "INR 450.00", "INR 531.00", "Sample Company"]) {
      expect(text).toContain(v);
    }
    for (const raw of ["CUSTOMER NAME", "INVOICE NO", "GRAND TOTAL", "SUB TOTAL"]) {
      expect(text).not.toContain(raw);
    }
  });
});
