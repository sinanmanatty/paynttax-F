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
  voucher_no: string;
  voucher_type: "receipt" | "payment";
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

export const getAccountingVouchers = (voucherType?: "receipt" | "payment") =>
  api.get("/accounting/vouchers", {
    params: voucherType ? { voucher_type: voucherType } : undefined,
  });

export const getAccountingVoucherById = (voucherId: number) =>
  api.get(`/accounting/vouchers/${voucherId}`);
