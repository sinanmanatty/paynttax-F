import api from "../../api/api";

// ─── Response Types ───────────────────────────────────────────────────────────

export interface TransactionItemOut {
  product_name: string;
  product_code: string;
  qty:          number;
  unit:         string;
  rate:         number;
  amount:       number;
  discount_pct: number;
  tax_pct:      number;
  tax_amt:      number;
  total:        number;
}

export interface TransactionOut {
  created_by?:       string;   // staff login name, "Admin", or "-"
  id:                number;
  doc_type:          string;   // invoice | sales_return | credit_note | sales_order | delivery_note | quotation | proforma
  doc_no:            string;
  date?:             string;
  created_at?:       string;
  customer_id?:      number;
  customer_name:     string;
  phone:             string;
  trn_no:            string;
  employee_id?:      number;
  branch_name:       string;
  currency:          string;
  tax_mode:          string;
  payment_method:    string;
  sub_total:         number;
  tax_amount:        number;
  discount_amount:   number;
  adjustment_amount: number;
  grand_total:       number;
  status:            string;
  narration:         string;
  items:             TransactionItemOut[];
}

export interface TransactionHistoryParams {
  from_date?:   string;   // "2026-07-01"
  to_date?:     string;
  doc_type?:    string;   // filter to one document type
  customer_id?: number;
}

export interface TransactionSummaryOut {
  total:             number;
  by_type:           Record<string, number>;
  invoice_value:     number;
  return_value:      number;
  credit_note_value: number;
}

// ─── API Calls ────────────────────────────────────────────────────────────────

export const getTransactionHistory = (params?: TransactionHistoryParams) =>
  api.get("/transaction-history", { params });

export const getTransactionSummary = () =>
  api.get("/transaction-history/summary");