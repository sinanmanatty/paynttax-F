import { describe, expect, it } from "vitest";
import { buildSavedNotePrintSnapshot, NOTE_PRINT_TYPE, type SavedNote } from "./noteReprint";

const base = { companyName: "Acme", companyAddress: "1 St", companyPhone: "9", trn: "T1", currencySymbol: "INR", country: "IN" };
const credit: SavedNote = {
  id: 1,
  voucher_no: "CN-0001",
  voucher_date: "2026-10-03T08:30:00Z",
  currency: "AED",
  ref_inv_no: "INV-0064",
  narration: "Damaged goods",
  payment_mode: "CREDIT",
  source_type: "sales_return",
  source_id: 5,
  grand_total: 118.5,
  status: "posted",
  lines: [
    { debit_credit: "Debit", ledger_name: "Sales Return", narration: null, debit_amount: 118.5, credit_amount: 0 },
    { debit_credit: "Credit", ledger_name: "Ameen Supermarket", narration: "Return", debit_amount: 0, credit_amount: 118.5 },
  ],
};

describe("saved note reprint snapshot", () => {
  it("uses stored number, date, total, currency and status", () => {
    const s = buildSavedNotePrintSnapshot("credit", credit, base);
    expect(s).toMatchObject({
      documentTitle: "Credit Note",
      numberLabel: "Credit Note No",
      invoiceNo: "CN-0001",
      total: 118.5,
      subtotal: 118.5,
      taxAmount: 0,
      currencySymbol: "AED",
      documentStatus: "posted",
      referenceNo: "INV-0064",
      terms: "Damaged goods",
    });
    expect(s.invoiceDate).toMatch(/^2026-10-0[34]$/);
  });

  it("customer is the linked return's customer, else the credit-side ledger", () => {
    expect(buildSavedNotePrintSnapshot("credit", credit, base, { id: 5, return_no: "SR-0007", customer_name: "Ameen Supermarket Ltd" }).customerName).toBe("Ameen Supermarket Ltd");
    expect(buildSavedNotePrintSnapshot("credit", credit, base).customerName).toBe("Ameen Supermarket");
  });

  it("shows linked return in the reference and marks Dr/Cr per line without changing amounts", () => {
    const s = buildSavedNotePrintSnapshot("credit", credit, base, { id: 5, return_no: "SR-0007" });
    expect(s.referenceNo).toBe("INV-0064 / SR-0007");
    expect(s.items.map((i) => [i.name, i.total, i.description])).toEqual([
      ["Sales Return", 118.5, "Dr"],
      ["Ameen Supermarket", 118.5, "Cr - Return"],
    ]);
  });

  it("debit note: SUPPLIER party label, debit-side ledger, purchase-return family", () => {
    const debit: SavedNote = {
      ...credit, voucher_no: "DN-0001", source_type: "purchase_return", ref_inv_no: null, status: "cancelled",
      lines: [
        { debit_credit: "Debit", ledger_name: "Kerala Tech", narration: null, debit_amount: 50, credit_amount: 0 },
        { debit_credit: "Credit", ledger_name: "Purchase Return", narration: null, debit_amount: 0, credit_amount: 50 },
      ],
      grand_total: 50,
    };
    const s = buildSavedNotePrintSnapshot("debit", debit, base);
    expect((s as { isLedgerDocument?: boolean }).isLedgerDocument).toBe(true);
    expect(s).toMatchObject({ documentTitle: "Debit Note", partyLabel: "Supplier", customerName: "Kerala Tech", total: 50, documentStatus: "cancelled" });
    expect(s.referenceNo).toBeUndefined();
    expect(NOTE_PRINT_TYPE).toEqual({ credit: "sales_return", debit: "purchase_return" });
  });

  it("falls back to tenant currency when the note has none", () => {
    expect(buildSavedNotePrintSnapshot("credit", { ...credit, currency: null }, base).currencySymbol).toBe("INR");
  });
});
