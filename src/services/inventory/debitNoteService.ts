import api from "../../api/api"; // ⚠️ adjust to your actual axios instance path

// ─── Types ─────────────────────────────────────────────────────────────────

export type DebitCredit = "Debit" | "Credit";

export interface DebitNoteLineCreate {
  debit_credit: DebitCredit;
  ledger_id?: number | null;
  ledger_name: string;
  narration?: string;
  debit_amount: number;
  credit_amount: number;
}

export interface DebitNoteCreate {
  voucher_date?: string;
  currency?: string;
  exchange_rate?: number;
  ref_inv_no?: string;
  narration?: string;
  payment_mode?: string;
  lines: DebitNoteLineCreate[];
}

export interface DebitNoteLineResponse {
  id: number;
  debit_credit: DebitCredit;
  ledger_id: number | null;
  ledger_name: string;
  narration: string | null;
  debit_amount: number;
  credit_amount: number;
}

export interface DebitNoteResponse {
  id: number;
  admin_id: number;
  voucher_no: number;
  voucher_date: string;
  currency: string;
  exchange_rate: number;
  ref_inv_no: string | null;
  narration: string | null;
  payment_mode: string;
  total_debit: number;
  total_credit: number;
  grand_total: number;
  status: string;
  created_at: string;
  lines: DebitNoteLineResponse[];
}

// ─── API calls ────────────────────────────────────────────────────────────

export const getNextVoucherNo = () => api.get("/debit-note/next-no");

export const createDebitNote = (payload: DebitNoteCreate) =>
  api.post<{ success: boolean; message: string; data: DebitNoteResponse }>(
    "/debit-note",
    payload
  );

export const getAllDebitNotes = () => api.get("/debit-note");

export const getDebitNoteById = (id: number | string) =>
  api.get(`/debit-note/${id}`);

export const getDebitNoteSummary = () => api.get("/debit-note/summary");

export const postDebitNote = (id: number | string) =>
  api.put(`/debit-note/${id}/post`);

export const cancelDebitNote = (id: number | string) =>
  api.put(`/debit-note/${id}/cancel`);