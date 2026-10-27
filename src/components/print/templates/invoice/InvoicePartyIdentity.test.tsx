import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import ClassicTemplate from "./ClassicTemplate";
import CompactTemplate from "./CompactTemplate";
import ModernTemplate from "./ModernTemplate";
import { withDocumentFields } from "../../../../utils/printDocumentFields";
import type { InvoiceTemplateProps } from "./invoiceTemplateTypes";

afterEach(cleanup);

const props = (over: Partial<InvoiceTemplateProps> = {}): Partial<InvoiceTemplateProps> => ({
  companyName: "Acme Retail",
  companyAddress: "1 Main St",
  companyPhone: "000",
  trn: "COMPANYGST111",
  country: "India",
  customerName: "Buyer Ltd",
  customerAddress: "5 Lake View, Kerala",
  customerPhone: "0484 7",
  customerTaxId: "PARTYGST222",
  invoiceNo: "X-1",
  invoiceDate: "2026-10-01",
  dueDate: "2026-10-01",
  paymentMode: "CASH",
  salesman: "",
  items: [],
  subtotal: 100,
  taxAmount: 0,
  discount: 0,
  total: 100,
  ...over,
});

const templates = [
  ["Classic", ClassicTemplate],
  ["Compact", CompactTemplate],
  ["Modern", ModernTemplate],
] as const;

describe.each(templates)("%s template party identity", (_name, Template) => {
  it("shows the party address, phone and own GSTIN, separate from the company GSTIN", () => {
    const { container } = render(<Template {...props()} />);
    const text = container.textContent || "";
    expect(text).toContain("5 Lake View, Kerala");
    expect(text).toContain("0484 7");
    expect(text).toContain("PARTYGST222");
    expect(text).toContain("COMPANYGST111");
    expect(text.indexOf("PARTYGST222")).not.toBe(text.indexOf("COMPANYGST111"));
  });

  it("renders no party tax row, and no empty rows, when the party has none", () => {
    const { container } = render(
      <Template {...props({ customerAddress: "", customerPhone: "", customerTaxId: "" })} />,
    );
    const text = container.textContent || "";
    expect(text).not.toContain("PARTYGST222");
    expect(text).toContain("COMPANYGST111");
    expect(text).not.toContain("undefined");
  });

  it("supplier documents keep the Supplier label", () => {
    const { container } = render(<Template {...props({ partyLabel: "Supplier" })} />);
    expect(container.textContent).toContain("Supplier");
    expect(container.textContent).not.toContain("Bill To");
  });
});

describe("document-specific fields (Classic)", () => {
  const render4 = (printType: string, over: Partial<InvoiceTemplateProps> = {}) =>
    render(<ClassicTemplate {...withDocumentFields(printType, props(over))} />).container.textContent || "";

  it("purchase: no blank Salesman, no Due Date, Purchase Details heading", () => {
    const text = render4("purchase", { salesman: "", partyLabel: "Supplier" });
    expect(text).not.toContain("Salesman");
    expect(text).not.toContain("Due Date");
    expect(text).toContain("Purchase Details");
    expect(text).not.toContain("Invoice Details");
  });

  it("blank payment mode is not rendered, a real one is", () => {
    expect(render4("sales_return", { paymentMode: "" })).not.toContain("Payment Mode");
    expect(render4("invoice", { paymentMode: "CASH" })).toContain("Payment Mode: CASH");
  });

  it("orders and returns get their own heading", () => {
    expect(render4("sales_order")).toContain("Order Details");
    expect(render4("purchase_return")).toContain("Return Details");
    expect(render4("quotation")).toContain("Quotation Details");
    expect(render4("delivery_note")).toContain("Delivery Details");
  });

  it("purchase order shows Expected Delivery only with a real delivery date", () => {
    expect(render4("purchase_order", { dueDate: "2026-10-09" })).toContain("Expected Delivery: 2026-10-09");
    expect(render4("purchase_order", { dueDate: "2026-10-01" })).not.toContain("Expected Delivery");
  });

  it("a real salesman value is kept", () => {
    expect(render4("invoice", { salesman: "Asha" })).toContain("Salesman: Asha");
  });
});
