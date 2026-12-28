import api from "../../api/api";

// ─── Request Types ────────────────────────────────────────────────────────────

export interface QuotationItemCreate {
  product_id?: number;
  product_name: string;
  product_code?: string;
  qty: number;
  unit: string;
  rate: number;
  discount_pct: number;
  tax_pct: number;
  tax_id?: number | null;
}

export interface QuotationCreate {
  customer_id?: number;
  customer_name?: string;
  trn_no?: string;
  phone?: string;
  email?: string;
  employee_id?: number;
  quotation_date?: string;
  branch_id?: number;
  branch_name?: string;
  stock_location_id?: number;
  currency?: string;
  tax_mode?: string;
  discount_amount?: number;
  adjustment_amount?: number;
  narration?: string;
  valid_until?: string | null;
  reference_no?: string | null;
  terms?: string | null;
  series?: string;
  user_id?: number;
  sales_ledger?: string;
  pricelist?: string;
  price_list_id?: number;
  currentUserId?: number;
  // Draft Management: "draft" -> document only. "posted" (default) -> final.
  status?: "draft" | "posted";
  items: QuotationItemCreate[];

}

// ─── Response Types ───────────────────────────────────────────────────────────

export interface QuotationItemOut {
  id: number;
  product_id?: number;
  product_name: string;
  product_code?: string;
  qty: number;
  unit: string;
  rate: number;
  amount: number;
  discount_pct: number;
  discount_amt: number;
  tax_pct: number;
  tax_id?: number | null;
  tax_amt: number;
  total: number;
}

export interface QuotationOut {
  id: number;
  admin_id: number;
  quotation_no: string;
  quotation_date: string;
  customer_id?: number;
  customer_name?: string;
  trn_no?: string;
  phone?: string;
  email?: string;
  employee_id?: number;
  branch_id?: number;
  branch_name?: string;
  currency: string;
  tax_mode: string;
  sub_total: number;
  tax_amount: number;
  discount_amount: number;
  adjustment_amount: number;
  grand_total: number;
  narration?: string;
  valid_until?: string | null;
  reference_no?: string | null;
  terms?: string | null;
  status: string;
  created_at: string;
  items: QuotationItemOut[];
}

export interface QuotationListItem {
  id: number;
  quotation_no: string;
  quotation_date?: string;
  date?: string;
  grand_total?: number;
  amount?: number;
}

// ─── API Calls ────────────────────────────────────────────────────────────────

export const getNextQuotationNo = () => api.get("/quotation/next-no");

export const createQuotation = (data: QuotationCreate) =>
  api.post("/quotation", data);

export const getAllQuotations = () => api.get("/quotation");

export const getQuotationById = (id: number) => api.get(`/quotation/${id}`);

export const updateQuotation = (id: number, data: QuotationCreate) =>
  api.put(`/quotation/${id}`, data);

// ─── Drafts ─────────────────────────────────────────────────────────────────

export const getQuotationDrafts = () => api.get("/quotation/drafts");

export const deleteDraftQuotation = (id: number) =>
  api.delete(`/quotation/${id}/draft`);

export const sendQuotation = (id: number) => api.put(`/quotation/${id}/send`);

export const acceptQuotation = (id: number) =>
  api.put(`/quotation/${id}/accept`);

export const rejectQuotation = (id: number) =>
  api.put(`/quotation/${id}/reject`);

export const getQuotationSummary = () => api.get("/quotation/summary");

/**
 * Fetch all quotations belonging to a given customer.
 * Backend: GET /quotation?customer_id={id}
 * (same base path as getAllQuotations — no "/billing" prefix, `api`
 * already carries whatever base the rest of this file's calls use)
 */
// unbilled=true leaves out quotations already billed, rejected, or moved to a live
// Sales Order or Delivery Note, for the "Create Invoice / Sales Order / Delivery Note From" pickers.
export const getQuotationsByCustomer = (customerId: number, unbilled = false) =>
  api.get("/quotation", { params: { customer_id: customerId, ...(unbilled ? { unbilled: true } : {}) } });
