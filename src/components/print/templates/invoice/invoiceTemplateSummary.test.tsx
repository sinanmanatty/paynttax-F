// A4 summary: Adjustment row only when a non-zero persisted adjustment
// exists, and the final row uses the document label.
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import ClassicTemplate from "./ClassicTemplate";
import CompactTemplate from "./CompactTemplate";
import ModernTemplate from "./ModernTemplate";
import type { InvoiceTemplateProps } from "./invoiceTemplateTypes";

afterEach(cleanup);

const props = (over: Partial<InvoiceTemplateProps> = {}): Partial<InvoiceTemplateProps> => ({
  companyName: "Acme",
  currencySymbol: "INR",
  items: [],
  subtotal: 1000,
  taxAmount: 180,
  discount: 50,
  total: 1130,
  ...over,
});

const templates = { Classic: ClassicTemplate, Compact: CompactTemplate, Modern: ModernTemplate } as const;

describe.each(Object.entries(templates))("%s summary", (_name, Template) => {
  it("no adjustment: no Adjustment row, default Total label (unchanged)", () => {
    const t = render(<Template {...props()} />).container.textContent || "";
    expect(t).not.toContain("Adjustment");
    expect(t).toContain("Total");
    expect(t).toContain("INR 1,130.00");
  });

  it("positive adjustment is shown", () => {
    const t = render(<Template {...props({ adjustment: 0.4, total: 1130.4 })} />).container.textContent || "";
    expect(t).toContain("Adjustment");
    expect(t).toContain("INR 0.40");
  });

  it("negative adjustment keeps its sign", () => {
    const t = render(<Template {...props({ adjustment: -0.6, total: 1129.4 })} />).container.textContent || "";
    expect(t).toContain("Adjustment");
    expect(t).toContain("-0.60");
  });

  it("uses the document-specific total label", () => {
    const t = render(<Template {...props({ totalLabel: "Credit Amount" })} />).container.textContent || "";
    expect(t).toContain("Credit Amount");
  });

  it("purchase grandTotalLabel: Grand Total with a breakdown, Total when flat", () => {
    const withBreakdown = render(<Template {...props({ grandTotalLabel: true })} />).container.textContent || "";
    expect(withBreakdown).toContain("Grand Total");
    cleanup();
    const flat = render(
      <Template {...props({ grandTotalLabel: true, taxAmount: 0, discount: 0, subtotal: 1000, total: 1000 })} />,
    ).container.textContent || "";
    expect(flat).not.toContain("Grand Total");
    expect(flat).toContain("Total");
  });

  it("non-purchase documents never say Grand Total", () => {
    const t = render(<Template {...props()} />).container.textContent || "";
    expect(t).not.toContain("Grand Total");
  });
});
