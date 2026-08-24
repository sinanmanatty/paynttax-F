// NOTE: adjust this import to match your actual axios instance path
// (same one used by invoiceService.ts / salesReturnService.ts).
import api from "../../api/api";

// ─── Types ─────────────────────────────────────────────────────────────────

export type DebitCredit = "Debit" | "Credit";

export interface CreditNoteLineCreate {
  debit_credit: DebitCredit;
  ledger_id?: number | null;
  ledger_name: string;
  narration?: string;
  debit_amount?: number;
  credit_amount?: number;
}

export interface CreditNoteCreate {
  voucher_date?: string;
  currency?: string;
  exchange_rate?: number;
  ref_inv_no?: string;
  narration?: string;
  payment_mode?: string;
  // 2026-08-24: optional link to the Sales Return this note is the paper
  // trail for — both or neither, see schemas/billing/creditNoteSchema.py
  // :: CreditNoteCreate.
  source_type?: "sales_return";
  source_id?: number;
  lines: CreditNoteLineCreate[];
}

// ─── Endpoints ───────────────────────────────────────────────────────────────

export const getNextVoucherNo = () =>
  api.get("/credit-note/next-no");

export const createCreditNote = (data: CreditNoteCreate) =>
  api.post("/credit-note", data);

export const getAllCreditNotes = () =>
  api.get("/credit-note");

export const getCreditNoteById = (creditNoteId: number) =>
  api.get(`/credit-note/${creditNoteId}`);

export const postCreditNote = (creditNoteId: number) =>
  api.put(`/credit-note/${creditNoteId}/post`);

export const cancelCreditNote = (creditNoteId: number) =>
  api.put(`/credit-note/${creditNoteId}/cancel`);

export const getCreditNoteSummary = () =>
  api.get("/credit-note/summary");