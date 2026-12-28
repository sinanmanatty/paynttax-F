import api from "../../api/api";

// ─── Request Types ────────────────────────────────────────────────────────────

export interface ProformaItemCreate {
  product_id?:    number;
  product_name:   string;
  product_code?:  string;
  specification?: string;
  qty:            number;
  unit:           string;
  rate:           number;
  discount_pct:   number;
  tax_pct:        number;
  tax_id?:        number | null;
}

export interface ProformaCreate {
  customer_id?:       number;
  customer_name?:     string;
  trn_no?:            string;
  phone?:             string;
  email?:             string;
  employee_id?:       number;
  branch_id?:         number;
  branch_name?:       string;
  stock_location_id?: number;
  currency?:          string;
  tax_mode?:          string;
  discount_amount?:   number;
  adjustment_amount?: number;
  payment_method?:    string;
  advance_amount?:    number;
  proforma_date?:     string;
  series?:            string;
  user_id?:           number;
  pricelist?:         string;
  narration?:         string;
  items:              ProformaItemCreate[];
}

export interface ProformaUpdate {
  customer_id?:       number;
  customer_name?:     string;
  trn_no?:            string;
  phone?:             string;
  email?:             string;
  employee_id?:       number;
  branch_id?:         number;
  branch_name?:       string;
  stock_location_id?: number;
  currency?:          string;
  tax_mode?:          string;
  discount_amount?:   number;
  adjustment_amount?: number;
  payment_method?:    string;
  advance_amount?:    number;
  narration?:         string;
  status?:            string;
  items?:             ProformaItemCreate[];
}

// ─── Response Types ───────────────────────────────────────────────────────────

export interface ProformaItemOut {
  id:            number;
  product_id?:   number;
  product_name:  string;
  product_code?: string;
  qty:           number;
  unit:          string;
  rate:          number;
  amount:        number;
  discount_pct:  number;
  discount_amt:  number;
  tax_pct:       number;
  tax_id?:       number | null;
  tax_amt:       number;
  total:         number;
}

export interface ProformaOut {
  id:                number;
  admin_id:          number;
  proforma_no:       string;
  proforma_date:     string;
  customer_id?:      number;
  customer_name?:    string;
  trn_no?:           string;
  phone?:            string;
  email?:            string;
  employee_id?:      number;
  branch_id?:        number;
  branch_name?:      string;
  currency:          string;
  tax_mode:          string;
  sub_total:         number;
  tax_amount:        number;
  discount_amount:   number;
  adjustment_amount: number;
  grand_total:       number;
  payment_method?:   string;
  advance_amount:    number;
  advance_received:  number;
  payment_received:  string;   // pending | partial | completed
  narration?:        string;
  status:            string;   // draft | sent | advance_pending | converted
  billing_status?:   string | null;   // open | billed, from the list endpoint
  billing_ref?:      string | null;   // bill number when billed
  created_at:        string;
  updated_at?:       string;
  items:             ProformaItemOut[];
}

export interface ProformaSummary {
  total:             number;
  draft:             number;
  sent:              number;
  advance_pending:   number;
  converted:         number;
  total_value:       number;
  total_advance_due: number;
  payment_status: {
    pending:   number;
    partial:   number;
    completed: number;
  };
}

// ─── API Calls ────────────────────────────────────────────────────────────────

export const getNextProformaNo = () =>
  api.get("/proforma/next-no");

export const createProforma = (data: ProformaCreate) =>
  api.post("/proforma", data);

export const getAllProformas = () =>
  api.get("/proforma");

export const getProformaById = (id: number) =>
  api.get(`/proforma/${id}`);

export const updateProforma = (id: number, data: ProformaUpdate) =>
  api.put(`/proforma/${id}`, data);

export const sendProforma = (id: number) =>
  api.put(`/proforma/${id}/send`);

export const markAdvancePending = (id: number) =>
  api.put(`/proforma/${id}/advance-pending`);

export const recordAdvancePayment = (id: number, amount: number) =>
  api.post(`/proforma/${id}/record-payment`, { amount });

export const convertProforma = (id: number) =>
  api.put(`/proforma/${id}/convert`);

export const getProformaSummary = () =>
  api.get("/proforma/summary");

// ─── Drafts ─────────────────────────────────────────────────────────────────
// Phase 3: "draft" is already the existing creation-time status for every
// Proforma Invoice — no new lifecycle value is introduced. These just add
// Draft History listing + delete-if-still-draft.

export const getProformaDrafts = () =>
  api.get("/proforma/drafts");

export const deleteDraftProforma = (id: number) =>
  api.delete(`/proforma/${id}/draft`);

/**
 * Fetch all proforma invoices belonging to a given customer.
 * Backend: GET /proforma?customer_id={id}
 */
export const getProformasByCustomer = (customerId: number, unbilled = false) =>
  api.get("/proforma", { params: { customer_id: customerId, ...(unbilled ? { unbilled: true } : {}) } });