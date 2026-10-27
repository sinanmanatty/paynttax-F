import { describe, expect, it } from "vitest";
import {
  DOT_MATRIX_DOCUMENT_FIELDS,
  isDotMatrixDocumentField,
  resolveDocumentField,
} from "./dotMatrixFields";

const invoice = {
  documentTitle: "Purchase Invoice",
  referenceNo: "PO-0007",
  customerName: "sajjad",
  customerAddress: "12 Market Rd, Kochi",
  customerPhone: "+91 99999 11111",
  customerTaxId: "32ABCDE1234F1Z5",
  trn: "29COMPANY0000A1Z9",
  country: "India",
  invoiceDate: "2026-09-30",
  dueDate: "2026-10-15",
  dueDateLabel: "Due Date",
  paymentMode: "CASH",
  taxAmount: 540,
  adjustment: -0.4,
  total: 3539.6,
  terms: "Goods once sold are not returnable",
  narration: "Monthly stock",
};

const r = (id: string, data: object = invoice, cur = "INR") =>
  resolveDocumentField(id, data as never, cur);

describe("E2 document field resolver", () => {
  it("resolves every new field from the snapshot", () => {
    expect(r("document-title")).toBe("Purchase Invoice");
    expect(r("reference-no")).toBe("PO-0007");
    expect(r("customer-address")).toBe("12 Market Rd, Kochi");
    expect(r("customer-phone")).toBe("+91 99999 11111");
    expect(r("due-date")).toBe("2026-10-15");
    expect(r("payment-mode")).toBe("CASH");
    expect(r("terms")).toBe("Goods once sold are not returnable");
    expect(r("document-narration")).toBe("Monthly stock");
  });

  it("party tax id is the party's, never the company's", () => {
    const v = r("customer-tax-id");
    expect(v).toContain("32ABCDE1234F1Z5");
    expect(v).not.toContain("29COMPANY0000A1Z9");
    // company number alone never leaks into the party field
    expect(r("customer-tax-id", { trn: "29COMPANY0000A1Z9" })).toBe("");
  });

  it("binds financial amounts straight from the snapshot without recalculating", () => {
    expect(r("tax-amount")).toBe("INR 540.00");
    expect(r("adjustment")).toBe("INR -0.40");
    // inconsistent snapshot: value is shown as-is, not derived from total
    expect(r("tax-amount", { ...invoice, taxAmount: 7, total: 100 })).toBe("INR 7.00");
  });

  it("renders blank, not placeholders, when data is missing", () => {
    for (const f of DOT_MATRIX_DOCUMENT_FIELDS) {
      expect(resolveDocumentField(f.id, {} as never, "INR")).toBe("");
    }
    expect(r("adjustment", { adjustment: 0 })).toBe("");
  });

  it("due date follows the document classification", () => {
    expect(r("due-date", { ...invoice, dueDateLabel: null })).toBe("");
    expect(r("due-date", { ...invoice, dueDate: invoice.invoiceDate })).toBe("");
  });

  it("ledger documents (vouchers, credit/debit notes) get no tax amount", () => {
    expect(r("tax-amount", { ...invoice, isVoucher: true })).toBe("");
    expect(r("tax-amount", { ...invoice, isLedgerDocument: true, taxAmount: 0 })).toBe("");
    expect(r("tax-amount", { ...invoice, taxAmount: 0 })).toBe("INR 0.00");
  });

  it("ignores ids it does not own so legacy ids keep working", () => {
    for (const id of ["customer", "invoice", "date", "salesman", "narration", "grand-total", "company-trn", "sl"]) {
      expect(isDotMatrixDocumentField(id)).toBe(false);
      expect(r(id)).toBeUndefined();
    }
  });
});
