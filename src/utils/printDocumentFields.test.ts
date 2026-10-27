import { describe, expect, it } from "vitest";
import {
  documentFieldsForPrintType,
  dueDateRow,
  showDueDate,
  thermalFooterText,
  withDocumentFields,
} from "./printDocumentFields";

describe("documentFieldsForPrintType", () => {
  it("gives each document its own details heading", () => {
    const title = (t: string) => documentFieldsForPrintType(t)?.detailsTitle;
    expect(title("invoice")).toBe("Invoice Details");
    expect(title("purchase")).toBe("Purchase Details");
    expect(title("quotation")).toBe("Quotation Details");
    expect(title("sales_order")).toBe("Order Details");
    expect(title("purchase_order")).toBe("Order Details");
    expect(title("delivery_note")).toBe("Delivery Details");
    expect(title("sales_return")).toBe("Return Details");
    expect(title("purchase_return")).toBe("Return Details");
  });

  it("is undefined for unclassified types (reports, vouchers, notes)", () => {
    for (const t of ["report", "voucher", "credit_note", "barcode", "", null, undefined]) {
      expect(documentFieldsForPrintType(t as any)).toBeUndefined();
    }
  });
});

describe("due date row", () => {
  it("is shown only when it differs from the document date", () => {
    expect(showDueDate({ dueDate: "2026-10-10", invoiceDate: "2026-10-01" })).toBe(true);
    expect(showDueDate({ dueDate: "2026-10-01", invoiceDate: "2026-10-01" })).toBe(false);
    expect(showDueDate({ dueDate: "", invoiceDate: "2026-10-01" })).toBe(false);
  });

  it("purchase order labels it Expected Delivery; others never invent one", () => {
    const po = withDocumentFields("purchase_order", { dueDate: "2026-10-09", invoiceDate: "2026-10-01" });
    expect(dueDateRow(po)).toEqual({ label: "Expected Delivery", value: "2026-10-09" });
    const noDelivery = withDocumentFields("purchase_order", { dueDate: "2026-10-01", invoiceDate: "2026-10-01" });
    expect(dueDateRow(noDelivery)).toBeNull();
    const quote = withDocumentFields("quotation", { dueDate: "2026-10-09", invoiceDate: "2026-10-01" });
    expect(dueDateRow(quote)).toBeNull();
    const purchase = withDocumentFields("purchase", { dueDate: "2026-10-01", invoiceDate: "2026-10-01" });
    expect(dueDateRow(purchase)).toBeNull();
  });

  it("keeps the legacy row when no label was supplied (gallery preview)", () => {
    expect(dueDateRow({ dueDate: "2026-10-01", invoiceDate: "2026-10-01" })).toEqual({
      label: "Due Date",
      value: "2026-10-01",
    });
  });
});

describe("withDocumentFields", () => {
  it("does not override values a caller set, and passes unknown types through", () => {
    const set = withDocumentFields("invoice", { detailsTitle: "Custom" });
    expect(set.detailsTitle).toBe("Custom");
    const data = { a: 1 };
    expect(withDocumentFields("report", data)).toBe(data);
    expect(withDocumentFields("invoice", null)).toBeNull();
  });
});

describe("thermal footer by document type", () => {
  const configured = "Thank you, visit again";
  it("keeps the configured footer for sales / POS and unclassified prints", () => {
    expect(thermalFooterText(withDocumentFields("invoice", {}), configured)).toBe(configured);
    expect(thermalFooterText(withDocumentFields("sales_return", {}), configured)).toBe(configured);
    expect(thermalFooterText({}, configured)).toBe(configured);
    expect(thermalFooterText(undefined, configured)).toBe(configured);
  });

  it("omits the retail message on purchase-side documents", () => {
    for (const t of ["purchase", "purchase_return"]) {
      expect(thermalFooterText(withDocumentFields(t, { terms: "x" }), configured)).toBe("");
    }
  });

  it("shows saved terms on quotations and orders instead of the retail message", () => {
    for (const t of ["quotation", "sales_order", "purchase_order", "delivery_note", "proforma_invoice"]) {
      expect(thermalFooterText(withDocumentFields(t, { terms: " Valid 15 days " }), configured)).toBe("Valid 15 days");
      expect(thermalFooterText(withDocumentFields(t, { terms: "" }), configured)).toBe("");
    }
  });
});
