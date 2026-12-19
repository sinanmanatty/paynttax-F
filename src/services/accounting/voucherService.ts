import api from "../../api/api";

export type AccountingVoucherLinePayload = {
  id?: number;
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
  // Journal only: one key per submission attempt; a retry of the same attempt returns the saved voucher.
  idempotency_key?: string;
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
  admin_id?: number;
  voucher_no: string;
  voucher_type: string;
  voucher_date: string | null;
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

export const getNextAccountingVoucherNo = (voucherType: string) =>
  api.get("/accounting/vouchers/next-no", { params: { voucher_type: voucherType } });

export const getAccountingVoucherById = (voucherId: number) =>
  api.get(`/accounting/vouchers/${voucherId}`);

// ── Bank Reconciliation ──────────────────────────────────────────────────
export type BankLedgerOption = {
  id: number;
  ledger_name: string;
};

export type BankReconciliationRow = {
  // Unreconciled line of a cancelled voucher / its offsetting reversal: kept
  // for history and book balance, never an actionable outstanding item.
  is_cancelled_pair?: boolean;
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
  cheque_number?: string | null;
  cheque_date?: string | null;
};

export type BankReconciliationData = {
  ledger_id: number;
  ledger_name: string;
  opening_balance: { amount: number; side: "Dr" | "Cr" };
  bank_balance_in_books: { amount: number; side: "Dr" | "Cr" };
  // Standard BRS as of to_date (or today): every uncleared line up to that
  // day, not only the rows in the visible date range.
  as_of_date?: string;
  not_reflected_in_bank?: { debit: number; credit: number };
  balance_as_per_bank?: { amount: number; side: "Dr" | "Cr" };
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

// ── Contra voucher (Cash/Bank transfer) + manual voucher cancellation ─────
export type ContraLedgerOption = {
  id: number;
  ledger_name: string;
  ledger_code?: string;
  status?: string;
  kind: "cash" | "bank";
};

export type ContraLinePayload = {
  ledger_id: number;
  entry_type: "Debit" | "Credit";
  // Decimal strings (max 2dp) -- never floats.
  debit_amount: string;
  credit_amount: string;
  narration?: string | null;
};

// Either `lines` (Journal-style, balanced) or the original two-account form.
export type ContraVoucherPayload = {
  voucher_date?: string | null;
  employee?: string | null;
  lines?: ContraLinePayload[];
  from_ledger_id?: number;
  to_ledger_id?: number;
  amount?: string;
  ref_no?: string | null;
  narration?: string | null;
  // One key per submission attempt: a retry of the same attempt returns the
  // already-saved voucher instead of posting a second transfer.
  idempotency_key?: string;
};

export const getContraLedgers = () => api.get("/accounting/contra/ledgers");

export const createContraVoucher = (payload: ContraVoucherPayload) =>
  api.post("/accounting/contra", payload);

export const cancelAccountingVoucher = (voucherId: number, reason?: string) =>
  api.post(`/accounting/vouchers/${voucherId}/cancel`, reason ? { reason } : undefined);

export const cancelVoucher = cancelAccountingVoucher;
