// @vitest-environment jsdom
// Sales Return print tax/taxable display (2026-09-24): a Sales Return line
// (pre-save preview via ProductTable's calcRow, the saved/reprint response,
// or the report-list reprint path) must print its own taxable/tax value --
// never the print component's qty*price fallback, which would show a
// margin return's sale value as "taxable" and would show an inclusive
// normal return's gross as "taxable". Mirrors the Sales Invoice fix
// (DesignerCanvas.normalTax.test.tsx / DesignerCanvas.margin.test.tsx) --
// same print component, same taxableAmount/taxAmount contract, this time
// populated by salesReturnPage.tsx's buildPrintSnapshot() and
// ReportListPage.tsx's buildInvoicePrintData() instead of billingPage.tsx.
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import DesignerCanvas from "./DesignerCanvas";
import { defaultDesignerSettings } from "./templateDesignerConfig";
import type { InvoiceTemplateProps } from "../templates/invoice/invoiceTemplateTypes";

afterEach(cleanup);

function renderRow(items: InvoiceTemplateProps["items"]) {
  const printData: InvoiceTemplateProps = {
    companyName: "QA", companyAddress: "", companyPhone: "", trn: "", country: "IN",
    customerName: "", customerAddress: "", customerPhone: "",
    invoiceNo: "SR-QA", invoiceDate: "2026-09-24", dueDate: "2026-09-24", paymentMode: "CASH", salesman: "",
    items,
    subtotal: 0, taxAmount: 0, discount: 0, total: 0, amountInWords: "", terms: "",
  } as any;
  const settings = structuredClone(defaultDesignerSettings) as any;
  settings.lineItemColumns = settings.lineItemColumns.map((c: any) => ({ ...c, visible: true }));
  const { container } = render(<DesignerCanvas settings={settings} printData={printData} />);
  const headers = Array.from(container.querySelectorAll("thead th")).map((th) => th.textContent?.trim());
  const row = Array.from(container.querySelectorAll("tbody tr")[0].querySelectorAll("td")).map((td) => td.textContent?.trim());
  const cell = (label: RegExp) => row[headers.findIndex((h) => h && label.test(h))];
  return { taxable: cell(/taxable/i), tax: cell(/(gst|tax|vat) amount/i), total: cell(/total amount/i) };
}

describe("sales return print tax/taxable display", () => {
  // A. normal exclusive return: qty 1 @ 100, 18% -> taxable 100 / tax 18.
  it("A: normal exclusive return prints its taxable/tax, not the fallback", () => {
    const r = renderRow([
      { name: "Return Item", description: "", qty: 1, price: 100, tax: 18, total: 118,
        components: [], taxableAmount: 100, taxAmount: 18 },
    ]);
    expect(r.taxable).toBe("100.00");
    expect(r.tax).toBe("18.00");
    expect(r.total).toBe("118.00");
  });

  // B. normal inclusive return: gross 118 at 18% -> taxable 100 / tax 18 /
  // total 118 (never the gross 118 shown as taxable).
  it("B: normal inclusive return prints the tax-exclusive taxable base, not the gross", () => {
    const r = renderRow([
      { name: "Inclusive Return Item", description: "", qty: 1, price: 118, tax: 18, total: 118,
        components: [], taxableAmount: 100, taxAmount: 18 },
    ]);
    expect(r.taxable).toBe("100.00");
    expect(r.tax).toBe("18.00");
    expect(r.taxable).not.toBe("118.00");
  });

  // C. linked margin return: full-qty reversal of a sale (120 sale, 100
  // cost) -> taxable 20 / tax 3.60, same frozen margin the original
  // invoice line printed.
  it("C: linked margin return prints the reversed frozen margin, not the sale value", () => {
    const r = renderRow([
      { name: "Margin Return Item", description: "", qty: 1, price: 120, tax: 18, total: 123.60,
        components: [], taxableAmount: 20, taxAmount: 3.60 },
    ]);
    expect(r.taxable).toBe("20.00");
    expect(r.tax).toBe("3.60");
    expect(r.total).toBe("123.60");
  });

  // D. partial linked margin return: 1 of 2 originally-sold margin units
  // returned -- taxable/tax recomputed on the partial consideration
  // (calcRow re-derives it for the reduced qty, not a naive half-split of
  // the original line's full-qty numbers), still frozen per-unit cost.
  it("D: partial linked margin return prints its own recomputed partial taxable/tax", () => {
    const r = renderRow([
      { name: "Margin Return Item (partial)", description: "", qty: 1, price: 120, tax: 18, total: 123.60,
        components: [], taxableAmount: 20, taxAmount: 3.60 },
    ]);
    expect(r.taxable).toBe("20.00");
    expect(r.tax).toBe("3.60");
  });

  // E. saved/reprint path: values as they come back from the persisted
  // return record (repository/billing/salesReturnRepository.py::_serialize
  // taxable_base/tax_amt, or reportsRepository.py::get_sales_return_report
  // taxableBase/taxAmount) -- printed exactly, no re-derivation.
  it("E: saved/reprint path prints the persisted taxable_base/tax_amt exactly", () => {
    const r = renderRow([
      { name: "Reprinted Return Item", description: "", qty: 1, price: 393.34, tax: 18, total: 393.34,
        components: [], taxableAmount: 333.34, taxAmount: 60.00 },
    ]);
    expect(r.taxable).toBe("333.34");
    expect(r.tax).toBe("60.00");
    expect(r.total).toBe("393.34");
  });
});
