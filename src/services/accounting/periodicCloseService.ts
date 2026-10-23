import api from "../../api/api";

export type PeriodicCloseException = {
  kind: string;
  is_blocking?: boolean;
  message?: string;
  product_id?: number;
  product_name?: string;
};

export type PeriodicCloseVoucherLine = {
  id: number;
  ledger_id: number;
  ledger_name: string;
  entry_type: "Dr" | "Cr";
  debit_amount: number;
  credit_amount: number;
};

export type PeriodicCloseVoucher = {
  id: number;
  voucher_no: string;
  voucher_type: string;
  voucher_date: string | null;
  status: string;
  is_reversal: boolean;
  reversed_voucher_id?: number | null;
  debit_total: number;
  credit_total: number;
  grand_total: number;
  narration?: string | null;
  lines: PeriodicCloseVoucherLine[];
};

export type PeriodicCloseStatusData = {
  admin_id: number;
  as_of: string;
  accounting_model: string;
  status: "PRE_CLOSE" | "POST_CLOSE" | "INVALIDATED";
  is_invalidated?: boolean;
  physical_valuation: number;
  gl_inventory_asset: number;
  unposted_difference: number;
  is_eligible_for_close: boolean;
  blocking_exceptions: PeriodicCloseException[];
  active_voucher: PeriodicCloseVoucher | null;
};

export type PeriodicClosePostResponse = {
  voucher_id?: number | null;
  voucher_no?: string | null;
  status: string;
  physical_valuation: number;
  prior_gl_inventory: number;
  adjustment_amount: number;
  as_of: string;
  voucher?: PeriodicCloseVoucher | null;
};

export type PeriodicCloseCancelResponse = {
  reversed_voucher_id: number;
  reversal_voucher_id: number;
  reversal_voucher_no: string;
  status: string;
  reversal_voucher?: PeriodicCloseVoucher | null;
};

export const getPeriodicCloseStatus = (as_of?: string) =>
  api.get("/accounting/periodic-close/status", { params: { as_of } });

export const postPeriodicClose = (payload: { as_of?: string; narration?: string; confirmed: boolean }) =>
  api.post("/accounting/periodic-close", payload);

export const cancelPeriodicClose = (voucherId: number) =>
  api.post(`/accounting/periodic-close/${voucherId}/cancel`);

export const getPeriodicCloseHistory = () =>
  api.get("/accounting/periodic-close/history");
