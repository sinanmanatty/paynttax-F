import api from "../../api/api";

export type AccountingVoucherLinePayload = {
  ledger_id: number;
  ledger_name: string;
  entry_type: "Debit" | "Credit";
  debit_amount: number;
  credit_amount: number;
  narration?: string | null;
};

export type AccountingVoucherPayload = {
  // Optional/ignored — the backend is the sole authority on voucher
  // numbers (VoucherNumberService). Don't send one; the created voucher's
  // real number comes back in the response.
  voucher_no?: string;
  voucher_type: "receipt" | "payment" | "journal";
  voucher_date?: string | null;
  series?: string | null;
  employee?: string | null;
  currency?: string | null;
  ref_no?: string | null;
  narration?: string | null;
  payment_mode?: string | null;
  bank_id?: number | null;
  cheque_number?: string | null;
  cheque_date?: string | null;
  pdc_cheque?: boolean;
  debit_total: number;
  credit_total: number;
  grand_total: number;
  lines: AccountingVoucherLinePayload[];
};

export const createAccountingVoucher = (payload: AccountingVoucherPayload) =>
  api.post("/accounting/vouchers", payload);

// ── Journal / listing shape ──────────────────────────────────────────────
// Broader than AccountingVoucherPayload above: covers every voucher_type
// that can show up in the Journal list, including future system-generated
// ones from the posting engine (voucher_type there is a free-text label
// like "Sales Invoice", not restricted to receipt/payment).
export type AccountingVoucherRecord = {
  id: number;
  voucher_no: string;
  voucher_type: string;
  voucher_date: string | null;
  series?: string | null;
  narration?: string | null;
  debit_total: number;
  credit_total: number;
  grand_total: number;
  source_type?: string | null;
  source_id?: number | null;
  is_system_generated: boolean;
  is_reversal: boolean;
  reversed_voucher_id?: number | null;
  status: string;
  created_by?: string | null;
  created_by_role?: string | null;
  created_at?: string | null;
  lines: AccountingVoucherLinePayload[];
};

export const getAccountingVouchers = (voucherType?: string) =>
  api.get("/accounting/vouchers", {
    params: voucherType ? { voucher_type: voucherType } : undefined,
  });

export const getAccountingVoucherById = (voucherId: number) =>
  api.get(`/accounting/vouchers/${voucherId}`);

// ── Bank Reconciliation ──────────────────────────────────────────────────
export type BankLedgerOption = {
  id: number;
  ledger_name: string;
};

export type BankReconciliationRow = {
  id: number;
  date: string | null;
  voucher_no: string;
  voucher_type: string;
  ledger_name: string;
  narration?: string | null;
  debit: number;
  credit: number;
  cleared_date: string | null;
  is_reconciled: boolean;
  reconciled_by?: string | null;
  reconciled_at?: string | null;
};

export type BankReconciliationData = {
  ledger_id: number;
  ledger_name: string;
  opening_balance: { amount: number; side: "Dr" | "Cr" };
  bank_balance_in_books: { amount: number; side: "Dr" | "Cr" };
  rows: BankReconciliationRow[];
};

export const getBankLedgers = () =>
  api.get("/accounting/bank-reconciliation/ledgers");

export const getBankReconciliation = (params: {
  ledger_id: number;
  from_date?: string;
  to_date?: string;
}) => api.get("/accounting/bank-reconciliation", { params });

export const setLineReconciliation = (
  lineId: number,
  data: { cleared_date: string | null; is_reconciled: boolean },
) => api.patch(`/accounting/bank-reconciliation/lines/${lineId}`, data);
