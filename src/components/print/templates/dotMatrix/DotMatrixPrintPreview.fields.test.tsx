import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import DotMatrixPrintPreview from "./DotMatrixPrintPreview";

afterEach(cleanup);

const data = {
  customerName: "sajjad",
  invoiceNo: "PINV-0090",
  invoiceDate: "2026-09-30",
  salesman: "",
  terms: "Pay in 15 days",
  subtotal: 3000,
  discount: 0,
  total: 3000,
  taxAmount: 0,
  items: [{ name: "Widget", description: "", qty: 10, price: 300, tax: 0, total: 3000 }],
  currencySymbol: "INR",
};
const f = (id: string, label = id.toUpperCase()) => ({ id, label, x: 10, y: 10, width: 100 });
const text = (c: HTMLElement) => c.textContent || "";

describe("DotMatrixPrintPreview E2 compatibility", () => {
  it("saved templates with only legacy ids print as before (narration still prints terms)", () => {
    const { container } = render(
      <DotMatrixPrintPreview
        printData={data}
        customTemplate={{ designerFields: [f("customer"), f("invoice"), f("date"), f("narration"), f("grand-total"), f("salesman")] }}
      />,
    );
    const t = text(container);
    expect(t).toContain("sajjad");
    expect(t).toContain("PINV-0090");
    expect(t).toContain("Pay in 15 days");
    expect(t).toContain("INR 3,000.00");
    expect(t).toContain("-"); // legacy placeholder for empty salesman unchanged
  });

  it("new fields print party values; party vs company tax ids stay separate", () => {
    const { container } = render(
      <DotMatrixPrintPreview
        printData={{ ...data, customerTaxId: "32ABCDE1234F1Z5", trn: "29COMPANY0000A1Z9", customerAddress: "12 Market Rd", taxAmount: 540 }}
        customTemplate={{ designerFields: [f("customer-tax-id"), f("customer-address"), f("tax-amount")] }}
      />,
    );
    const t = text(container);
    expect(t).toContain("32ABCDE1234F1Z5");
    expect(t).not.toContain("29COMPANY0000A1Z9");
    expect(t).toContain("12 Market Rd");
    expect(t).toContain("INR 540.00");
  });

  it("missing new-field data renders blank, not the field label or '-'", () => {
    const { container } = render(
      <DotMatrixPrintPreview
        printData={{ ...data, taxAmount: undefined as never }}
        customTemplate={{ designerFields: [f("reference-no", "REFERENCE NO"), f("customer-phone", "PARTY PHONE"), f("tax-amount", "TAX AMOUNT")] }}
      />,
    );
    expect(text(container).trim()).toBe("");
  });

  it("an unknown id still prints its label (legacy behaviour)", () => {
    const { container } = render(
      <DotMatrixPrintPreview printData={data} customTemplate={{ designerFields: [f("field-123", "STATIC TEXT")] }} />,
    );
    expect(text(container)).toContain("STATIC TEXT");
  });

  it("ledger-line documents keep their Dr/Cr lines and get no tax amount", () => {
    const { container } = render(
      <DotMatrixPrintPreview
        printData={{ ...data, isLedgerDocument: true, documentTitle: "Credit Note", items: [{ name: "Sales Return", description: "Dr", qty: 1, price: 50, tax: 0, total: 50 }] }}
        customTemplate={{ designerFields: [f("document-title"), f("description"), f("tax-amount")] }}
      />,
    );
    const t = text(container);
    expect(t).toContain("Credit Note");
    expect(t).toContain("Sales Return");
    expect(t).not.toContain("INR 0.00");
  });

  it("E1 geometry unchanged: paper box in cm, widths converted from designer px", () => {
    const { container } = render(
      <DotMatrixPrintPreview printData={data} customTemplate={{ pageSettings: { paperWidth: 24.2, paperHeight: 28 }, designerFields: [{ ...f("date"), width: 72 }] }} />,
    );
    const box = container.querySelector<HTMLElement>("div[style*='24.2cm']")!;
    expect(box.style.height).toBe("28cm");
    expect(container.querySelector<HTMLElement>("span[style*='width']")!.style.width).toBe("2cm");
  });
});
