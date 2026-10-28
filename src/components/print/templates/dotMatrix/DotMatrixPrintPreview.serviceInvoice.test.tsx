// The fixed-width text invoice prints only for a document that asks for it
// (saved Service Invoice) and only when no dot-matrix template applies. Saved
// templates and every other document keep the positional stationery layout.
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import DotMatrixPrintPreview from "./DotMatrixPrintPreview";

afterEach(cleanup);

const data = {
  companyName: "company1", documentTitle: "Service Invoice", invoiceNo: "SRV-0002", invoiceDate: "2026-10-28",
  customerName: "Rahman Electronics", salesman: "Arjun Nair", currencySymbol: "INR",
  items: [{ name: "AC Repair Service", description: "Quarterly AMC visit", qty: 2, price: 1500, tax: 18, total: 3140.49 }],
  subtotal: 3500, discount: 50, taxAmount: 621, total: 4071,
};

describe("DotMatrixPrintPreview text layout", () => {
  it("Service Invoice without a template: the fixed-width text invoice", () => {
    const { container } = render(<DotMatrixPrintPreview printData={{ ...data, dotMatrixTextLayout: true }} />);
    const pre = container.querySelector("pre");
    expect(container.querySelector('[data-dot-matrix-text="true"]')).not.toBeNull();
    expect(pre?.textContent).toContain("SERVICE INVOICE");
    expect(pre?.textContent).toContain("Quarterly AMC visit");
    expect(pre?.textContent).toContain("4,071.00");
  });

  it("a saved template is respected, even for a Service Invoice", () => {
    const template = { designerFields: [{ id: "invoice", label: "INVOICE NO", x: 10, y: 10, width: 80 }] };
    const { container } = render(<DotMatrixPrintPreview printData={{ ...data, dotMatrixTextLayout: true }} customTemplate={template} />);
    expect(container.querySelector("pre")).toBeNull();
    expect(container.textContent).toContain("SRV-0002");
  });

  it("other documents (no flag) keep the default positional layout", () => {
    const { container } = render(<DotMatrixPrintPreview printData={{ ...data, documentTitle: "Tax Invoice" }} />);
    expect(container.querySelector("pre")).toBeNull();
    expect(container.querySelector('[data-dot-matrix-text="true"]')).toBeNull();
    expect(container.textContent).toContain("Rahman Electronics");
  });
});
