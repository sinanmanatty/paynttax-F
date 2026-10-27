// Saved Credit Note / Debit Note -> invoice-shaped print snapshot, so notes
// reprint through the normal PrintRenderer pipeline (any print mode / saved
// template). Everything is taken from the saved record - stored amounts,
// stored currency, stored status. Nothing is recalculated.
import type { PrintCompanyProfile } from "./printCompanyProfile";
import { printableDate } from "./savedInvoicePrint";

export type NoteKind = "credit" | "debit";

export type SavedNoteLine = {
  debit_credit: "Debit" | "Credit" | string;
  ledger_name: string;
  narration?: string | null;
  debit_amount: number;
  credit_amount: number;
};

export type SavedNote = {
  id: number;
  voucher_no: string;
  voucher_date: string;
  currency?: string | null;
  ref_inv_no?: string | null;
  narration?: string | null;
  payment_mode?: string | null;
  source_type?: string | null;
  source_id?: number | null;
  grand_total: number;
  status: string;
  lines: SavedNoteLine[];
};

export type LinkedReturn = {
  id: number;
  return_no?: string | null;
  customer_name?: string | null;
  supplier_name?: string | null;
};

type Base = Pick<
  PrintCompanyProfile,
  "companyName" | "companyAddress" | "companyPhone" | "trn" | "currencySymbol" | "country"
>;

export const NOTE_PRINT_TYPE: Record<NoteKind, "sales_return" | "purchase_return"> = {
  // A Credit Note is the paper trail of a Sales Return, a Debit Note of a
  // Purchase Return, so they use those document families' template choice.
  credit: "sales_return",
  debit: "purchase_return",
};

const noteTitle = (kind: NoteKind) => (kind === "credit" ? "Credit Note" : "Debit Note");

export function buildSavedNotePrintSnapshot(
  kind: NoteKind,
  note: SavedNote,
  base: Base,
  linked?: LinkedReturn | null,
) {
  const lines = Array.isArray(note.lines) ? note.lines : [];
  const partySide = kind === "credit" ? "Credit" : "Debit";
  const linkedParty = kind === "credit" ? linked?.customer_name : linked?.supplier_name;
  const partyFromLines = lines
    .filter((line) => line.debit_credit === partySide)
    .map((line) => line.ledger_name)
    .filter(Boolean)
    .join(", ");
  const references = [note.ref_inv_no, linked?.return_no]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean);
  const date = printableDate(note.voucher_date);

  return {
    ...base,
    // The note's own stored currency wins over the tenant's current one.
    currencySymbol: note.currency || base.currencySymbol,
    documentTitle: noteTitle(kind),
    isLedgerDocument: true,
    totalLabel: kind === "credit" ? "Credit Amount" : "Debit Amount",
    numberLabel: `${noteTitle(kind)} No`,
    invoiceNo: note.voucher_no,
    invoiceDate: date,
    dueDate: date,
    ...(references.length
      ? { referenceLabel: "Reference", referenceNo: references.join(" / ") }
      : {}),
    documentStatus: note.status,
    partyLabel: kind === "credit" ? ("Customer" as const) : ("Supplier" as const),
    customerName: linkedParty || partyFromLines,
    customerPhone: "",
    customerAddress: "",
    paymentMode: note.payment_mode || "",
    salesman: "",
    items: lines.map((line) => {
      const amount = Number(line.debit_amount || 0) || Number(line.credit_amount || 0);
      const side = line.debit_credit === "Debit" ? "Dr" : "Cr";
      return {
        name: line.ledger_name || "-",
        description: line.narration ? `${side} - ${line.narration}` : side,
        qty: 1,
        price: amount,
        tax: 0,
        total: amount,
      };
    }),
    subtotal: Number(note.grand_total || 0),
    taxAmount: 0,
    discount: 0,
    total: Number(note.grand_total || 0),
    amountInWords: "",
    terms: note.narration || "",
    bankDetails: null,
  };
}
