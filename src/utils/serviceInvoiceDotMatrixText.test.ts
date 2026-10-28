// Fixed-width Service Invoice dot-matrix text: every line fits 80 columns,
// nothing is clipped, and the printed totals are the saved values.
import { describe, expect, it } from "vitest";
import type { InvoiceTemplateProps } from "../components/print/templates/invoice/invoiceTemplateTypes";
import { SERVICE_DOT_MATRIX_COLUMNS, buildServiceInvoiceDotMatrixLines, wrapText } from "./serviceInvoiceDotMatrixText";

// Same saved values as the verified A4/thermal print of SRV-0002.
const fixture = (over: Partial<InvoiceTemplateProps> = {}): Partial<InvoiceTemplateProps> => ({
  companyName: "company1", companyAddress: "kannur", companyPhone: "1234567890", trn: "123", country: "India",
  currencySymbol: "INR", documentTitle: "Service Invoice", invoiceNo: "SRV-0002", invoiceDate: "2026-10-28",
  customerName: "Rahman Electronics", customerAddress: "Near Bus Stand Payyannur Kannur, Kerala, 670307",
  customerPhone: "0498 5202002", customerTaxId: "32ABCDE1234F2Z4", salesman: "Arjun Nair", paymentMode: "MULTIPLE",
  payments: [{ mode: "CASH", amount: 1000 }, { mode: "CREDIT", amount: 3071 }],
  items: [
    { name: "AC Repair Service", description: "Quarterly AMC visit - 2 split ACs", qty: 2, price: 1500, tax: 18, total: 3140.4857, discountAmount: 300 },
    { name: "AC Repair Service", description: "Gas top-up and coil cleaning", qty: 1, price: 800, tax: 18, total: 930.5143 },
  ],
  subtotal: 3500, discount: 50, taxAmount: 621, total: 4071,
  extraDetailRows: [{ label: "Credit Period", value: "30 days" }, { label: "Due Date", value: "2026-11-27" }],
  taxBreakdown: [{ label: "CGST 9%", amount: 310.5 }, { label: "SGST 9%", amount: 310.5 }],
  ...over,
});
const text = (d = fixture()) => buildServiceInvoiceDotMatrixLines(d).join("\n");
const lineWith = (d: Partial<InvoiceTemplateProps>, needle: string) =>
  buildServiceInvoiceDotMatrixLines(d).find((l) => l.includes(needle)) || "";

describe("Service Invoice dot-matrix text", () => {
  it("every line fits the 80-column form", () => {
    for (const line of buildServiceInvoiceDotMatrixLines(fixture())) {
      expect(line.length).toBeLessThanOrEqual(SERVICE_DOT_MATRIX_COLUMNS);
    }
  });

  it("prints the letterhead, the SERVICE INVOICE title and the document details", () => {
    const t = text();
    for (const s of ["COMPANY1", "kannur", "Ph: 1234567890", "GSTIN: 123", "SERVICE INVOICE", "Invoice No  : SRV-0002",
      "Date        : 2026-10-28", "Customer    : Rahman Electronics", "Phone       : 0498 5202002",
      "GSTIN       : 32ABCDE1234F2Z4", "Salesman    : Arjun Nair", "Credit      : 30 days",
      "Due Date    : 2026-11-27", "Payment     : MULTIPLE"]) expect(t).toContain(s);
    expect(t).not.toContain("SIMPLIFIED");
  });

  it("item rows: service, scope, qty, full rate, line discount, tax % and amount", () => {
    const first = lineWith(fixture(), "  1 AC Repair Service");
    expect(first).toMatch(/AC Repair Service\s+2\s+1,500\.00\s+300\.00\s+18%\s+3,140\.49$/);
    expect(text()).toContain("    Quarterly AMC visit - 2 split ACs");
    expect(lineWith(fixture(), "  2 AC Repair Service")).toMatch(/1\s+800\.00\s+18%\s+930\.51$/);
  });

  it("totals are the saved values, aligned in the amount column, and reconcile", () => {
    const d = fixture();
    const rows = ["Sub Total", "Less: Invoice Discount", "CGST 9%", "SGST 9%", "Total Tax", "GRAND TOTAL (INR)"]
      .map((label) => lineWith(d, label));
    expect(rows.map((r) => r.trim().split(/\s+/).pop())).toEqual(["3,500.00", "50.00", "310.50", "310.50", "621.00", "4,071.00"]);
    for (const r of rows) expect(r.length).toBe(SERVICE_DOT_MATRIX_COLUMNS);          // right edge = amount column
    expect(3500 - 50 + 621).toBe(4071);
    expect(310.5 + 310.5).toBe(621);
    expect(text()).toContain("Payment: CASH 1,000.00 | CREDIT 3,071.00");
  });

  it("large amounts and long text are wrapped or kept whole, never clipped", () => {
    // 12,50,000.00 rate / 1,25,000.00 discount / 14,75,000.00 amount all fit their columns.
    const d = fixture({
      items: [{ name: "Annual Maintenance Contract for Central Air Conditioning Plant", description: "Includes quarterly preventive maintenance visits, filter replacement and emergency call-outs within 24 hours",
        qty: 1, price: 1250000, tax: 18, total: 1475000, discountAmount: 125000 }],
      subtotal: 1250000, discount: 0, taxAmount: 225000, total: 1475000, taxBreakdown: [],
    });
    const lines = buildServiceInvoiceDotMatrixLines(d);
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(SERVICE_DOT_MATRIX_COLUMNS);
    const t = lines.join("\n");
    for (const s of ["12,50,000.00", "1,25,000.00", "14,75,000.00", "2,25,000.00"]) expect(t).toContain(s);
    const words = (s: string) => s.split(/\s+/).filter(Boolean);
    const printed = words(t);
    for (const w of words("Annual Maintenance Contract for Central Air Conditioning Plant")) expect(printed).toContain(w);
    for (const w of words("within 24 hours")) expect(printed).toContain(w);
    expect(t).toContain("Tax                       :");
    expect(t).not.toContain("Less: Invoice Discount");
  });

  it("blank optional details are left out, not printed as dashes", () => {
    const t = text(fixture({ salesman: "", customerTaxId: "", extraDetailRows: [], payments: [{ mode: "CASH", amount: 4071 }] }));
    for (const s of ["Salesman", "Credit", "Due Date", "Payment: "]) expect(t).not.toContain(s);
    expect(t).not.toMatch(/: -$/m);
  });

  it("wrapText splits long words instead of dropping characters", () => {
    expect(wrapText("ABCDEFGHIJ KL", 4)).toEqual(["ABCD", "EFGH", "IJ", "KL"]);
  });
});
