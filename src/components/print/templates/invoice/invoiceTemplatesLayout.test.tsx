// D2: A4 readability. Presentation only - amounts are shown exactly as given.
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import ClassicTemplate from "./ClassicTemplate";
import CompactTemplate from "./CompactTemplate";
import ModernTemplate from "./ModernTemplate";
import type { InvoiceTemplateProps } from "./invoiceTemplateTypes";
import { showDiscountRow, showTaxRow } from "../../../../utils/printSummaryRows";

afterEach(cleanup);

const item = (name: string, over = {}) => ({ name, description: "", qty: 1, price: 100, tax: 0, total: 100, ...over });
const props = (over: Partial<InvoiceTemplateProps> = {}): Partial<InvoiceTemplateProps> => ({
  companyName: "Acme", currencySymbol: "INR", items: [item("A")],
  subtotal: 100, taxAmount: 0, discount: 0, total: 100, ...over,
});
const templates = { Classic: ClassicTemplate, Compact: CompactTemplate, Modern: ModernTemplate } as const;
const text = (c: HTMLElement) => c.textContent || "";

describe("summary row rules", () => {
  it("drops only zero rows that carry no meaning", () => {
    expect(showDiscountRow(props())).toBe(false);
    expect(showTaxRow(props())).toBe(false);
    expect(showDiscountRow(props({ discount: 5 }))).toBe(true);
    expect(showTaxRow(props({ taxAmount: 18 }))).toBe(true);
  });

  it("keeps Tax when any line carries tax even if the total is 0", () => {
    expect(showTaxRow(props({ items: [item("A", { tax: 5 })] }))).toBe(true);
    expect(showTaxRow(props({ items: [item("A", { taxAmount: 3 })] }))).toBe(true);
    expect(
      showTaxRow(props({ items: [item("A", { components: [{ component_name: "CGST", component_rate: 9, component_amount: 0 }] })] })),
    ).toBe(true);
  });

  it("restaurant bills keep every row as before", () => {
    expect(showDiscountRow(props({ orderTypeLabel: "Dine In" }))).toBe(true);
    expect(showTaxRow(props({ tableName: "T1" }))).toBe(true);
  });
});

describe.each(Object.entries(templates))("%s A4 layout", (_n, Template) => {
  it("no Discount / Tax row for a document with neither; Subtotal and Total remain", () => {
    const t = text(render(<Template {...props()} />).container);
    expect(t).not.toContain("Discount");
    expect(t).not.toMatch(/\bTax\b.*INR 0\.00/);
    expect(t).toContain("Subtotal");
    expect(t).toContain("INR 100.00");
  });

  it("keeps Discount and Tax rows with their exact amounts when applicable", () => {
    const t = text(render(<Template {...props({ discount: 50, taxAmount: 180, subtotal: 1000, total: 1130 })} />).container);
    expect(t).toContain("Discount");
    expect(t).toContain("INR 50.00");
    expect(t).toContain("INR 180.00");
    expect(t).toContain("INR 1,130.00");
  });

  it("final Total label rules are unchanged", () => {
    expect(text(render(<Template {...props({ totalLabel: "Credit Amount" })} />).container)).toContain("Credit Amount");
    cleanup();
    expect(text(render(<Template {...props({ grandTotalLabel: true, taxAmount: 18, discount: 0, total: 118 })} />).container)).toContain("Grand Total");
  });

  it("financial cells never wrap and rows never split across pages", () => {
    const { container } = render(<Template {...props({ items: [item("A", { price: 1234567.89, total: 1234567.89 })] })} />);
    const moneyCell = Array.from(container.querySelectorAll("td")).find((td) => td.textContent?.includes("12,34,567.89"))!;
    expect(moneyCell.className).toContain("whitespace-nowrap");
    expect(container.querySelector("tbody tr")!.className).toContain("break-inside-avoid");
  });

  it("long product names wrap instead of overlapping; duplicate names keep every row", () => {
    const long = "X".repeat(120);
    const { container } = render(<Template {...props({ items: [item(long), item(long), item("B")] })} />);
    expect(container.querySelectorAll("tbody tr")).toHaveLength(3);
    const nameCell = container.querySelector("tbody tr td")!;
    expect(nameCell.className).toContain("break-words");
  });

  it("long documents: header row once in <thead> (repeats per page), all rows, summary after the table", () => {
    const many = Array.from({ length: 90 }, (_, i) => item(`Item ${i + 1}`));
    const { container } = render(<Template {...props({ items: many, subtotal: 9000, total: 9000, terms: "Net 30" })} />);
    expect(container.querySelectorAll("thead")).toHaveLength(1);
    expect(container.querySelectorAll("tbody tr")).toHaveLength(90);
    const html = container.innerHTML;
    expect(html.indexOf("Subtotal")).toBeGreaterThan(html.lastIndexOf("Item 90"));
    expect(container.querySelector(".break-inside-avoid:not(tr)")).toBeTruthy();
  });

  it.each([
    ["sales return", { documentTitle: "Sales Return", numberLabel: "Return No", partyLabel: "Customer" as const, referenceLabel: "Invoice", referenceNo: "INV-1" }],
    ["purchase invoice", { documentTitle: "Purchase Invoice", partyLabel: "Supplier" as const, customerName: "Sup Ltd" }],
    ["quotation", { documentTitle: "Quotation", numberLabel: "Quotation No", dueDateLabel: null }],
    ["delivery note", { documentTitle: "Delivery Note", numberLabel: "Delivery Note No", dueDateLabel: null }],
  ])("%s keeps its labels and party identity", (_label, extra) => {
    const t = text(render(<Template {...props({ customerName: "Party X", invoiceNo: "DOC-7", ...extra })} />).container);
    expect(t).toContain((extra as { documentTitle: string }).documentTitle);
    expect(t).toContain((extra as { customerName?: string }).customerName ?? "Party X");
    expect(t).toContain("DOC-7");
    if ((extra as { partyLabel?: string }).partyLabel === "Supplier") expect(t).toContain("Supplier");
    if ((extra as { referenceNo?: string }).referenceNo) expect(t).toContain("INV-1");
  });
});
