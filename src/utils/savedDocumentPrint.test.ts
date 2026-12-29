import { describe, expect, it } from "vitest";
import { buildSavedDocumentPrintSnapshot, documentReference, formPrintExtras } from "./savedDocumentPrint";

const base = { companyName: "Acme", companyAddress: "", companyPhone: "", trn: "", currencySymbol: "INR", country: null } as any;

describe("savedDocumentPrint", () => {
  it("purchase order: due date is delivery date, saved currency beats tenant currency", () => {
    const s = buildSavedDocumentPrintSnapshot(
      "purchase_order",
      { id: 1, order_no: "PO-1", order_date: "2026-10-01T00:00:00", delivery_date: "2026-10-09T00:00:00", supplier_name: "S", currency: "USD", items: [], grand_total: 5 },
      base,
    );
    expect(s.dueDate).toMatch(/^2026-10-0[89]/);
    expect(s.invoiceDate).toMatch(/^2026-10-0[12]/);
    expect(s.currencySymbol).toBe("USD");
    expect(s.documentTitle).toBe("Purchase Order");
  });
  it("falls back to tenant currency when document has none", () => {
    expect(buildSavedDocumentPrintSnapshot("quotation", { id: 1, quotation_no: "Q", items: [] }, base).currencySymbol).toBe("INR");
  });
  it("delivery note reference label follows source_type; none without sources", () => {
    expect(documentReference("delivery_note", { id: 1, source_type: "invoice", source_nos: "INV-1, INV-2" })).toEqual({ referenceLabel: "Invoice", referenceNo: "INV-1, INV-2" });
    expect(documentReference("delivery_note", { id: 1 })).toEqual({});
    expect(documentReference("sales_order", { id: 1 })).toEqual({});
  });
  it("proforma keeps saved totals and line values, not recalculated", () => {
    const s = buildSavedDocumentPrintSnapshot(
      "proforma_invoice",
      { id: 1, proforma_no: "PF-1", status: "sent", sub_total: 200, discount_amount: 20, tax_amount: 9, grand_total: 189, items: [{ product_name: "X", qty: 2, rate: 100, amount: 200, discount_amt: 20, tax_pct: 5 }] },
      base,
    );
    expect(s).toMatchObject({ subtotal: 200, discount: 20, taxAmount: 9, total: 189, documentStatus: "sent", terms: "Proforma Invoice – Not a tax invoice" });
    expect(s.items[0]).toMatchObject({ name: "X", price: 100, total: 180 });
  });
  it("prints the new commercial details: validity, delivery date, references, dispatch and address", () => {
    const q = buildSavedDocumentPrintSnapshot(
      "quotation",
      { id: 1, quotation_no: "QUO-1", quotation_date: "2026-12-28T00:00:00", valid_until: "2027-01-15", reference_no: "RFQ-7", terms: "50% advance", narration: "Thanks", items: [] },
      base,
    );
    expect(q.dueDate).toMatch(/^2027-01-1[45]/);
    expect(q).toMatchObject({ referenceLabel: "Customer Ref", referenceNo: "RFQ-7", terms: "50% advance — Thanks" });
    const so = buildSavedDocumentPrintSnapshot(
      "sales_order",
      { id: 2, order_no: "SO-1", order_date: "2026-12-28T00:00:00", expected_delivery_date: "2027-01-05", quotation_no: "QUO-1", customer_reference: "PO-55", items: [] },
      base,
    );
    expect(so.dueDate).toMatch(/^2027-01-0[45]/);
    expect(so).toMatchObject({ referenceLabel: "Quotation / Customer PO", referenceNo: "QUO-1 / PO-55" });
    const dn = buildSavedDocumentPrintSnapshot(
      "delivery_note",
      { id: 3, note_no: "DN-1", vehicle_no: "KL-10-AB-1234", eway_bill_no: "1234", delivery_address: "Godown 2, Kochi", items: [] },
      base,
    );
    expect(dn).toMatchObject({ customerAddress: "", terms: "Deliver to: Godown 2, Kochi · Vehicle: KL-10-AB-1234 · E-Way Bill: 1234" });
  });
  it("formPrintExtras: loaded currency + reference for form prints", () => {
    expect(formPrintExtras("sales_order", { currency: "AED", quotation_no: "QT-9" }, "INR")).toEqual({
      currencySymbol: "AED", numberLabel: "Order No", referenceLabel: "Quotation", referenceNo: "QT-9",
    });
    expect(formPrintExtras("quotation", {}, "INR").currencySymbol).toBe("INR");
  });
});
