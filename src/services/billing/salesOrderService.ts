import api from "../../api/api";

// ─── Request Types ────────────────────────────────────────────────────────────

export interface SalesOrderItemCreate {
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

export interface SalesOrderCreate {
  customer_id?: number;
  customer_name?: string;
  trn_no?: string;
  phone?: string;
  email?: string;
  employee_id?: number;
  order_date?: string;
  branch_id?: number;
  branch_name?: string;
  stock_location_id?: number;
  currency?: string;
  tax_mode?: string;
  payment_method?: string;
  discount_amount?: number;
  adjustment_amount?: number;
  narration?: string;
  expected_delivery_date?: string | null;
  customer_reference?: string | null;
  series?: string;
  user_id?: number;
  sales_ledger?: string;
  pricelist?: string;
  price_list_id?: number;
  quotation_id?: number;
  quotation_no?: string;
  // Draft Management: "draft" -> document only. "posted" (default) -> final.
  status?: "draft" | "posted";
  items: SalesOrderItemCreate[];
}

// ─── Response Types ───────────────────────────────────────────────────────────

export interface SalesOrderItemOut {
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

export interface SalesOrderOut {
  id: number;
  admin_id: number;
  order_no: string;
  order_date: string;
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
  payment_method: string;
  sub_total: number;
  tax_amount: number;
  discount_amount: number;
  adjustment_amount: number;
  grand_total: number;
  narration?: string;
  expected_delivery_date?: string | null;
  customer_reference?: string | null;
  status: string;
  quotation_id?: number;
  quotation_no?: string;
  created_at: string;
  items: SalesOrderItemOut[];
}

// ─── API Calls ────────────────────────────────────────────────────────────────

export const getNextSalesOrderNo = () => api.get("/sales-order/next-no");

export const createSalesOrder = (data: SalesOrderCreate) =>
  api.post("/sales-order", data);

export const getAllSalesOrders = () => api.get("/sales-order");

export const getSalesOrderById = (id: number) => api.get(`/sales-order/${id}`);

export const updateSalesOrder = (id: number, data: SalesOrderCreate) =>
  api.put(`/sales-order/${id}`, data);

// ─── Drafts ─────────────────────────────────────────────────────────────────

export const getSalesOrderDrafts = () => api.get("/sales-order/drafts");

export const deleteDraftSalesOrder = (id: number) =>
  api.delete(`/sales-order/${id}/draft`);

export const getSalesOrderFromQuotation = (quotationId: number) =>
  api.get(`/sales-order/from-quotation/${quotationId}`);

export const confirmSalesOrder = (id: number) =>
  api.put(`/sales-order/${id}/confirm`);

export const cancelSalesOrder = (id: number) =>
  api.put(`/sales-order/${id}/cancel`);

export const getSalesOrderSummary = () => api.get("/sales-order/summary");
