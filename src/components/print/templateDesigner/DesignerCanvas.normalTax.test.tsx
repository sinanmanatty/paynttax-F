// @vitest-environment jsdom
// Normal-invoice print tax/taxable display (2026-09-24): every saved line
// (margin or not, exclusive or inclusive, discounted or not) must print its
// own stored taxableAmount/taxAmount -- never 0.00, never the gross amount
// as taxable, and never a value recomputed by the print component itself.
// Mirrors the call-site fix in billingPage.tsx/InvoiceHistoryModal.tsx/
// POSPaymentPage.tsx, which now always forward item.taxable_base/tax_amt
// instead of gating them behind is_tax_on_margin.
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import DesignerCanvas from "./DesignerCanvas";
import { defaultDesignerSettings } from "./templateDesignerConfig";
import type { InvoiceTemplateProps } from "../templates/invoice/invoiceTemplateTypes";

afterEach(cleanup);

function renderRow(items: InvoiceTemplateProps["items"], totals: Partial<InvoiceTemplateProps> = {}) {
  const printData: InvoiceTemplateProps = {
    companyName: "QA", companyAddress: "", companyPhone: "", trn: "", country: "IN",
    customerName: "", customerAddress: "", customerPhone: "",
    invoiceNo: "INV-QA", invoiceDate: "2026-09-24", dueDate: "2026-09-24", paymentMode: "CASH", salesman: "",
    items,
    subtotal: 0, taxAmount: 0, discount: 0, total: 0, amountInWords: "", terms: "",
    ...totals,
  } as any;
  const settings = structuredClone(defaultDesignerSettings) as any;
  settings.lineItemColumns = settings.lineItemColumns.map((c: any) => ({ ...c, visible: true }));
  const { container } = render(<DesignerCanvas settings={settings} printData={printData} />);
  const headers = Array.from(container.querySelectorAll("thead th")).map((th) => th.textContent?.trim());
  const row = Array.from(container.querySelectorAll("tbody tr")[0].querySelectorAll("td")).map((td) => td.textContent?.trim());
  const cell = (label: RegExp) => row[headers.findIndex((h) => h && label.test(h))];
  return {
    text: container.textContent || "",
    taxable: cell(/taxable/i),
    tax: cell(/(gst|tax|vat) amount/i),
    rate: cell(/rate/i),
    total: cell(/total amount/i),
  };
}

describe("normal invoice print tax/taxable display", () => {
  // A. normal exclusive line: taxable 100, tax 18 -> print shows 100 / 18
  it("A: normal exclusive line prints its saved taxable/tax, not 0.00", () => {
    const r = renderRow([
      { name: "Normal Item", description: "", qty: 1, price: 100, tax: 18, total: 118,
        components: [], taxableAmount: 100, taxAmount: 18 },
    ]);
    expect(r.taxable).toBe("100.00");
    expect(r.tax).toBe("18.00");
    expect(r.total).toBe("118.00");
  });

  // B. normal inclusive line: gross 118 at 18% -> print shows taxable 100 /
  // tax 18 / total 118 (never the gross 118 shown as taxable).
  it("B: normal inclusive line prints the tax-exclusive taxable base, not the gross", () => {
    const r = renderRow([
      { name: "Inclusive Item", description: "", qty: 1, price: 118, tax: 18, total: 118,
        components: [], taxableAmount: 100, taxAmount: 18 },
    ]);
    expect(r.taxable).toBe("100.00");
    expect(r.tax).toBe("18.00");
    expect(r.total).toBe("118.00");
    expect(r.taxable).not.toBe("118.00");
  });

  // C. margin exclusive: sale 120 cost 100 -> print shows taxable 20 / tax 3.60
  it("C: margin exclusive line still prints frozen margin, not full sale value", () => {
    const r = renderRow([
      { name: "Margin Item", description: "", qty: 1, price: 120, tax: 18, total: 123.60,
        components: [], taxableAmount: 20, taxAmount: 3.60 },
    ]);
    expect(r.taxable).toBe("20.00");
    expect(r.tax).toBe("3.60");
    expect(r.total).toBe("123.60");
  });

  // D. margin inclusive: stored taxable_base/tax_amt printed exactly, no
  // re-derivation (non-round numbers to prove they pass through untouched).
  it("D: margin inclusive line prints stored taxable_base/tax_amt exactly", () => {
    const r = renderRow([
      { name: "Margin Inclusive Item", description: "", qty: 1, price: 393.34, tax: 18, total: 393.34,
        components: [], taxableAmount: 333.34, taxAmount: 60.00 },
    ]);
    expect(r.taxable).toBe("333.34");
    expect(r.tax).toBe("60.00");
    expect(r.total).toBe("393.34");
  });

  // E. discounted normal line: qty 2 @ 100, 10% line discount -> net 180,
  // tax 18% of 180 = 32.40. Print values must match the saved line, not a
  // qty*price re-derivation (which would wrongly show taxable 200.00).
  it("E: discounted normal line prints saved post-discount values", () => {
    const r = renderRow([
      { name: "Discounted Item", description: "", qty: 2, price: 100, tax: 18, total: 212.40,
        components: [], taxableAmount: 180, taxAmount: 32.40 },
    ]);
    expect(r.taxable).toBe("180.00");
    expect(r.tax).toBe("32.40");
    expect(r.total).toBe("212.40");
    expect(r.taxable).not.toBe("200.00");
  });
});
