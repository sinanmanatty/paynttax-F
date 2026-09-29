// @vitest-environment jsdom
// Tax-on-Margin print check (2026-09-24): a margin line prints its frozen
// taxable margin + stored GST, never the selling value as taxable value.
// Values mirror backend test_margin_acquisition_smoke_2026_09_24 (batch,
// exclusive): sell 1000, cost 800 -> taxable 200, GST 36, payable 1036.00.
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import DesignerCanvas from "./DesignerCanvas";
import { defaultDesignerSettings } from "./templateDesignerConfig";
import type { InvoiceTemplateProps } from "../templates/invoice/invoiceTemplateTypes";

afterEach(cleanup);

const printData: InvoiceTemplateProps = {
  companyName: "QA", companyAddress: "", companyPhone: "", trn: "", country: "IN",
  customerName: "", customerAddress: "", customerPhone: "",
  invoiceNo: "INV-QA", invoiceDate: "2026-09-24", dueDate: "2026-09-24", paymentMode: "CASH", salesman: "",
  items: [
    { name: "QA Batch Laptop", description: "", qty: 1, price: 1000, tax: 18, total: 1000,
      components: [], taxableAmount: 200, taxAmount: 36 },
  ],
  subtotal: 1000, taxAmount: 36, discount: 0, total: 1036, amountInWords: "", terms: "",
} as any;

describe("margin invoice print", () => {
  it("taxable value = margin, GST = stored tax, grand total = 2dp payable", () => {
    const settings = structuredClone(defaultDesignerSettings) as any;
    settings.lineItemColumns = settings.lineItemColumns.map((c: any) => ({ ...c, visible: true }));
    const { container } = render(<DesignerCanvas settings={settings} printData={printData} />);
    const headers = Array.from(container.querySelectorAll("thead th")).map((th) => th.textContent?.trim());
    const row = Array.from(container.querySelectorAll("tbody tr")[0].querySelectorAll("td")).map((td) => td.textContent?.trim());
    const cell = (label: RegExp) => row[headers.findIndex((h) => h && label.test(h))];
    expect(cell(/taxable/i)).toBe("200.00");
    expect(cell(/(gst|tax|vat) amount/i)).toBe("36.00");
    expect(cell(/rate/i)).toBe("1000.00");
    const text = container.textContent || "";
    expect(text).toContain("1036.00");
    expect(text).toContain("36.00");
    console.log("HEADERS", JSON.stringify(headers), "ROW", JSON.stringify(row));
  });
});
