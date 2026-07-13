import api from "../../api/api";

// ─── Request Types ────────────────────────────────────────────────────────────

export interface InvoiceItemCreate {
  product_id?:   number;
  product_name:  string;
  product_code?: string;
  qty:           number;
  unit:          string;
  rate:          number;
  discount_pct:  number;
  tax_pct:       number;
}

export type InvoiceSourceType = "sales_order" | "quotation" | "delivery_note" | "kot";

export interface InvoiceCreate {
  customer_id?:       number;
  customer_name?:     string;
  trn_no?:            string;
  phone?:             string;
  email?:             string;
  employee_id?:       number;
  invoice_date?:      string;
  branch_id?:         number;
  branch_name?:       string;
  currency?:          string;
  tax_mode?:          string;
  payment_method?:    string;
  discount_amount?:   number;
  adjustment_amount?: number;
  narration?:         string;
  source_type?:       InvoiceSourceType;
  source_id?:         number;
  source_no?:         string;
  items:              InvoiceItemCreate[];
  payments?: { mode: string; amount: number }[];

}

// ─── Response Types ───────────────────────────────────────────────────────────

export interface InvoiceItemOut {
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
  tax_amt:       number;
  total:         number;
}

export interface InvoiceOut {
  id:                number;
  admin_id:          number;
  invoice_no:        string;
  invoice_date:      string;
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
  payment_method:    string;
  sub_total:         number;
  tax_amount:        number;
  discount_amount:   number;
  adjustment_amount: number;
  grand_total:       number;
  narration?:        string;
  status:            string;
  source_type?:      InvoiceSourceType;
  source_id?:        number;
  source_no?:        string;
  created_at:        string;
  items:             InvoiceItemOut[];
}

// ─── API Calls ────────────────────────────────────────────────────────────────

export const getNextInvoiceNo = () =>
  api.get("/sale/next-no");

export const createInvoice = (data: InvoiceCreate) =>
  api.post("/sale", data);

export const getAllInvoices = () =>
  api.get("/sale");

export const getInvoiceById = (id: number) =>
  api.get(`/sale/${id}`);

export const postInvoice = (id: number) =>
  api.put(`/sale/${id}/post`);

export const payInvoice = (id: number) =>
  api.put(`/sale/${id}/pay`);

export const cancelInvoice = (id: number) =>
  api.put(`/sale/${id}/cancel`);

export const getInvoiceSummary = () =>
  api.get("/sale/summary");

/**
 * Prefill an Invoice from a single source document — Sales Order,
 * Quotation, Delivery Note, or KOT (single-select only).
 */
export const getInvoiceFromSource = (sourceType: InvoiceSourceType, sourceId: number) =>
  api.get("/sale/from-source", {
    params: { source_type: sourceType, source_id: sourceId },
  });

/** Lookups used by the "Create Invoice From" modal, one per source type. */
export const getSalesOrdersByCustomer = (customerId: number) =>
  api.get("/sale/sales-orders-by-customer", { params: { customer_id: customerId } });

export const getDeliveryNotesByCustomer = (customerId: number) =>
  api.get("/sale/delivery-notes-by-customer", { params: { customer_id: customerId } });

export const getKotsByCustomer = (customerId: number) =>
  api.get("/sale/kots-by-customer", { params: { customer_id: customerId } });