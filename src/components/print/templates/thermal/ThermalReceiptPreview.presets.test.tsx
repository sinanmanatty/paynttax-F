// The two built-in presets: Amount column adds up to the saved subtotal, tax
// table only from saved values that reconcile, older saved ids keep working.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import type { InvoiceTemplateProps } from "../invoice/invoiceTemplateTypes";

let width = "80mm";
vi.mock("../../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({
    settings: {
      thermalReceiptWidth: width, thermalFontSize: "normal", thermalShowQty: true, thermalShowRate: true,
      thermalShowTax: true, thermalShowDiscount: true, thermalShowPaymode: true, thermalShowCustomer: true,
      thermalFooterText: "Thank you, visit again", thermalHeaderText: "",
    },
  }),
}));

import ThermalReceiptPreview from "./ThermalReceiptPreview";
import { receiptLineAmounts, receiptTaxParts, receiptTaxSummary } from "./thermalReceiptMath";
import { thermalVariant } from "./thermalVariants";

afterEach(() => { cleanup(); width = "80mm"; });

const line = (name: string, qty: number, price: number, tax: number) => {
  const taxableAmount = qty * price;
  const taxAmount = Math.round(taxableAmount * tax) / 100;
  return {
    name, description: "", qty, price, tax, taxableAmount, taxAmount, total: taxableAmount + taxAmount,
    components: ["CGST", "SGST"].map((component_name) => ({
      component_name, component_rate: tax / 2, component_amount: taxAmount / 2,
    })),
  };
};

// Exclusive GST bill: line totals carry tax, rates and subtotal do not.
const bill = (over: Partial<InvoiceTemplateProps> = {}): Partial<InvoiceTemplateProps> => ({
  country: "India", currencySymbol: "INR", invoiceNo: "POS-1", invoiceDate: "30-11-2026", salesman: "Anu",
  paymentMode: "MULTIPLE", payments: [{ mode: "CASH", amount: 444 }, { mode: "UPI", amount: 1000 }],
  items: [line("Rice", 1, 520, 5), line("Oil", 3, 148, 5), line("Dishwash", 2, 135, 18), line("Paste", 1, 96, 18)],
  subtotal: 1330, taxAmount: 114.08, discount: 0, adjustment: -0.08, total: 1444,
  ...over,
});

const amounts = (c: HTMLElement) =>
  [...c.querySelectorAll('[data-thermal-cell="amount"]')].map((n) => n.textContent);

describe("amount column", () => {
  it("prints qty x rate when it adds up to the saved subtotal", () => {
    const { container } = render(<ThermalReceiptPreview printData={bill()} />);
    expect(amounts(container)).toEqual(["520.00", "444.00", "270.00", "96.00"]);
    expect(container.textContent).toContain("SUB TOTAL:1,330.00");
    expect(container.textContent).toContain("ROUND OFF:-0.08");
    expect(container.textContent).toContain("GRAND TOTAL:INR 1,444.00");
  });

  it("keeps the saved line total for tax-inclusive prices and says Taxable Value", () => {
    const data = bill({
      items: [{ name: "Tea", description: "", qty: 2, price: 59, tax: 18, total: 118, taxableAmount: 100, taxAmount: 18 }],
      subtotal: 100, taxAmount: 18, adjustment: 0, total: 118,
    });
    expect(receiptLineAmounts(data)).toEqual({ amounts: [118], subtotalLabel: "TAXABLE VALUE", gross: false });
    const { container } = render(<ThermalReceiptPreview printData={data} />);
    expect(container.textContent).toContain("TAXABLE VALUE:100.00");
  });

  it("allows for a saved line discount, and falls back when the discount is not on the line", () => {
    const item = { name: "Pasta", description: "", qty: 2, price: 200, tax: 0, total: 340 };
    expect(receiptLineAmounts({ items: [{ ...item, discountAmount: 60 }], subtotal: 340 }).amounts).toEqual([400]);
    expect(receiptLineAmounts({ items: [item], subtotal: 340 }).amounts).toEqual([340]);
  });
});

describe("tax split and tax summary", () => {
  it("prints CGST and SGST totals and a rate-wise table that reconciles", () => {
    const { container } = render(<ThermalReceiptPreview printData={bill()} />);
    const text = container.textContent || "";
    expect(text).toContain("CGST:57.04");
    expect(text).toContain("SGST:57.04");
    expect(receiptTaxSummary(bill(), "GST")).toEqual({
      columns: ["CGST", "SGST"],
      rows: [
        { rate: 5, taxable: 964, taxes: [24.1, 24.1] },
        { rate: 18, taxable: 366, taxes: [32.94, 32.94] },
      ],
      taxable: 1330,
      taxes: [57.04, 57.04],
    });
    expect(container.querySelector('[data-thermal-part="tax-summary"]')).not.toBeNull();
  });

  const halves = (taxAmount: number) => {
    const item = line("Odd", 1, 100, 5);
    return bill({
      items: [{ ...item, taxAmount: 5.01, components: [
        { component_name: "CGST", component_rate: 2.5, component_amount: 2.505 },
        { component_name: "SGST", component_rate: 2.5, component_amount: 2.505 },
      ] }],
      subtotal: 100, taxAmount, adjustment: 0, total: 100 + taxAmount,
    });
  };

  it("keeps the split when rounding the halves differs by one paisa", () => {
    expect(receiptTaxParts(halves(5.01))).toEqual([
      { name: "CGST", amount: 2.51 }, { name: "SGST", amount: 2.51 },
    ]);
  });

  it("shows no split when the components miss the saved tax by more than a paisa", () => {
    expect(receiptTaxParts(halves(5.05))).toEqual([]);
  });

  it("hides the table when saved values are missing or disagree with the document", () => {
    const noTaxable = bill({ items: bill().items!.map((i) => ({ ...i, taxableAmount: undefined })) });
    expect(receiptTaxSummary(noTaxable, "GST")).toBeNull();
    expect(receiptTaxSummary(bill({ total: 1500 }), "GST")).toBeNull();
    expect(receiptTaxSummary(bill({ taxAmount: 120 }), "GST")).toBeNull();
    const { container } = render(<ThermalReceiptPreview printData={bill({ taxAmount: 120 })} />);
    expect(container.querySelector('[data-thermal-part="tax-summary"]')).toBeNull();
    expect(container.textContent).toContain("GST:120.00");
  });
});

describe("large amounts", () => {
  const lakh = () => {
    const item = line("Turbine", 10, 125000, 5);
    return bill({ items: [item], subtotal: 1250000, taxAmount: 62500, adjustment: 0, total: 1312500 });
  };

  it("lets a long amount widen its box rather than clip", () => {
    width = "58mm";
    const { container } = render(<ThermalReceiptPreview printData={lakh()} />);
    expect(container.querySelector('[data-thermal-cell="amount"]')?.className).toContain("min-w-max");
  });

  it("lists the tax summary one value per row when columns cannot fit", () => {
    width = "58mm";
    const { container } = render(<ThermalReceiptPreview printData={lakh()} />);
    const summary = container.querySelector('[data-thermal-part="tax-summary"]')?.textContent || "";
    expect(summary).toContain("Taxable:12,50,000.00");
    expect(summary).toContain("CGST:31,250.00");
    cleanup();
    width = "80mm";
    const wide = render(<ThermalReceiptPreview printData={bill()} />);
    expect(wide.container.querySelector('[data-thermal-part="tax-summary"]')?.textContent).toContain("GST%TaxableCGSTSGST");
  });
});

describe("presets", () => {
  it("maps every saved preset id to Retail Pro or Column Pro", () => {
    const map = [1, 2, 3, 4, 5, 6].map((n) => thermalVariant(`thermal_template_${n}`).label);
    expect(map).toEqual(["Retail Pro", "Column Pro", "Column Pro", "Column Pro", "Retail Pro", "Retail Pro"]);
    expect(thermalVariant(null).label).toBe("Retail Pro");
    expect(thermalVariant("custom:thermal:4").label).toBe("Retail Pro");
  });

  it("Column Pro numbers items on 80mm and uses the retail lines on 58mm", () => {
    const wide = render(<ThermalReceiptPreview printData={bill()} builtInTemplate="thermal_template_2" />);
    expect(wide.container.querySelectorAll("th")).toHaveLength(4);
    expect(wide.container.textContent).toContain("1. Rice");
    cleanup();
    width = "58mm";
    const narrow = render(<ThermalReceiptPreview printData={bill()} builtInTemplate="thermal_template_2" />);
    expect(narrow.container.querySelectorAll("th")).toHaveLength(2);
    expect(narrow.container.textContent).toContain("3 × 148.00");
  });

  it("prints salesman once and no second thank-you line", () => {
    const { container } = render(<ThermalReceiptPreview printData={bill()} builtInTemplate="thermal_template_6" />);
    const text = container.textContent || "";
    expect(text.split("Anu").length - 1).toBe(1);
    expect(text.toUpperCase().split("THANK YOU").length - 1).toBe(1);
  });
});

// Saved values of a posted India invoice: 4-decimal tax, 10% line discounts.
const discounted = (): Partial<InvoiceTemplateProps> => bill({
  items: [
    { name: "Chicken Biryani", description: "", qty: 1, price: 250, tax: 0, total: 225, discountAmount: 25,
      taxableAmount: 225, taxAmount: 0, components: [] },
    { name: "Claw Hammer", description: "", qty: 1, price: 593.22, tax: 18, total: 629.9996, discountAmount: 59.322,
      taxableAmount: 533.898, taxAmount: 96.1016, components: [
        { component_name: "CGST", component_rate: 9, component_amount: 48.0508 },
        { component_name: "SGST", component_rate: 9, component_amount: 48.0508 },
      ] },
  ],
  subtotal: 758.898, taxAmount: 96.1016, discount: 0, adjustment: 0, total: 855,
});

const discounts = (c: HTMLElement) =>
  [...c.querySelectorAll('[data-thermal-cell="line-discount"]')].map((n) => n.textContent);

describe("saved India invoice with line discounts", () => {
  it("keeps the CGST/SGST split for 4-decimal saved tax", () => {
    expect(receiptTaxParts(discounted())).toEqual([
      { name: "CGST", amount: 48.05 }, { name: "SGST", amount: 48.05 },
    ]);
    const { container } = render(<ThermalReceiptPreview printData={discounted()} />);
    expect(container.textContent).toContain("CGST:48.05");
    expect(container.textContent).toContain("SGST:48.05");
    expect(container.textContent).not.toContain("GST:96.10");
  });

  for (const template of ["thermal_template_1", "thermal_template_2"] as const) {
    it(`${template}: amount column less line discounts adds up to the subtotal`, () => {
      const { container } = render(<ThermalReceiptPreview printData={discounted()} builtInTemplate={template} />);
      expect(amounts(container)).toEqual(["250.00", "593.22"]);
      expect(discounts(container)).toEqual(["-25.00", "-59.32"]);
      const column = [...amounts(container), ...discounts(container)].reduce((sum, v) => sum + Number(v), 0);
      expect(column.toFixed(2)).toBe("758.90");
      const first = container.querySelector('[data-thermal-part="items"] tbody tr')?.textContent || "";
      expect(first.indexOf("250.00")).toBeLessThan(first.indexOf("Disc"));
    });
  }

  it("shows the discount as a note only when the amount already carries it", () => {
    const data = bill({
      items: [{ name: "Tea", description: "", qty: 2, price: 59, tax: 18, total: 106.2, discountAmount: 11.8,
        taxableAmount: 90, taxAmount: 16.2 }],
      subtotal: 90, taxAmount: 16.2, adjustment: -0.2, total: 106,
    });
    const { container } = render(<ThermalReceiptPreview printData={data} />);
    expect(amounts(container)).toEqual(["106.20"]);
    expect(discounts(container)).toEqual([]);
    expect(container.textContent).toContain("Disc: -11.80");
  });
});
