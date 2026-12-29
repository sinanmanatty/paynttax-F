import api from "../../api/api";

// ─── Request Types ────────────────────────────────────────────────────────────

export interface DeliveryNoteItemCreate {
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

export interface DeliveryNoteCreate {
  customer_id?: number;
  customer_name?: string;
  trn_no?: string;
  phone?: string;
  email?: string;
  employee_id?: number;
  note_date?: string;
  branch_id?: number;
  branch_name?: string;
  stock_location_id?: number;
  currency?: string;
  tax_mode?: string;
  discount_amount?: number;
  adjustment_amount?: number;
  narration?: string;
  vehicle_no?: string | null;
  transporter?: string | null;
  lr_no?: string | null;
  eway_bill_no?: string | null;
  delivery_address?: string | null;
  series?: string;
  user_id?: number;
  sales_ledger?: string;
  pricelist?: string;
  source_type?: "sales_order" | "quotation";
  source_ids?: number[];
  source_nos?: string[];
  // Draft Management: "draft" -> document only. "posted" (default) -> final.
  status?: "draft" | "posted";
  items: DeliveryNoteItemCreate[];
}

// ─── Response Types ───────────────────────────────────────────────────────────

export interface DeliveryNoteItemOut {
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

export interface DeliveryNoteOut {
  id: number;
  admin_id: number;
  note_no: string;
  note_date: string;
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
  vehicle_no?: string | null;
  transporter?: string | null;
  lr_no?: string | null;
  eway_bill_no?: string | null;
  delivery_address?: string | null;
  status: string;
  source_type?: string;
  source_ids?: string;
  source_nos?: string;
  created_at: string;
  items: DeliveryNoteItemOut[];
}

// ─── API Calls ────────────────────────────────────────────────────────────────

export const getNextDeliveryNoteNo = () => api.get("/delivery-note/next-no");

export const createDeliveryNote = (data: DeliveryNoteCreate) =>
  api.post("/delivery-note", data);

export const getAllDeliveryNotes = () => api.get("/delivery-note");

export const getDeliveryNoteById = (id: number) =>
  api.get(`/delivery-note/${id}`);

export const updateDeliveryNote = (id: number, data: DeliveryNoteCreate) =>
  api.put(`/delivery-note/${id}`, data);

// ─── Drafts ─────────────────────────────────────────────────────────────────

export const getDeliveryNoteDrafts = () => api.get("/delivery-note/drafts");

export const deleteDraftDeliveryNote = (id: number) =>
  api.delete(`/delivery-note/${id}/draft`);

export const issueDeliveryNote = (id: number) =>
  api.put(`/delivery-note/${id}/issue`);

export const deliverDeliveryNote = (id: number) =>
  api.put(`/delivery-note/${id}/deliver`);

export const cancelDeliveryNote = (id: number) =>
  api.put(`/delivery-note/${id}/cancel`);

export const getDeliveryNoteSummary = () => api.get("/delivery-note/summary");

/**
 * Prefill a Delivery Note from one or more Sales Orders or Quotations
 * (same source type only — cannot mix). Backend merges header info from
 * the first source and concatenates all items.
 */
export const getDeliveryNoteFromSource = (
  sourceType: "sales_order" | "quotation",
  sourceIds: number[],
) =>
  api.get("/delivery-note/from-source", {
    params: {
      source_type: sourceType,
      source_ids: sourceIds.join(","),
    },
  });

/**
 * Fetch all Sales Orders belonging to a given customer — used by the
 * "Create Delivery Note From" modal when the user picks Sales Order
 * as the source type.
 */
export const getSalesOrdersByCustomer = (customerId: number) =>
  api.get("/delivery-note/sales-orders-by-customer", {
    params: { customer_id: customerId },
  });
