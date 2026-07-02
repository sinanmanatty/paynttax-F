import api from "../../api/api";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface PurchaseOrderItemCreate {
  product_id:   number;
  product_name: string;
  product_code?: string;
  qty:          number;
  unit:         string;
  rate:         number;
  discount_pct: number;
  tax_pct:      number;
}

export interface PurchaseOrderCreate {
  supplier_id:       number;
  order_date?:       string;
  delivery_date?:    string;
  employee_id?:      number;
  stock_location_id?: number;
  currency:          string;
  tax_mode:          string;
  comment?:          string;
  narration?:        string;
  items:             PurchaseOrderItemCreate[];
}

// ─── API Calls ────────────────────────────────────────────────────────────────

export const getNextOrderNo = () =>
  api.get("/purchase-order/next-no");

export const createPurchaseOrder = (data: PurchaseOrderCreate) =>
  api.post("/purchase-order", data);

export const getAllPurchaseOrders = () =>
  api.get("/purchase-order");

export const getPurchaseOrderById = (id: number) =>
  api.get(`/purchase-order/${id}`);

export const updatePurchaseOrder = (id: number, data: Partial<PurchaseOrderCreate>) =>
  api.put(`/purchase-order/${id}`, data);

export const cancelPurchaseOrder = (id: number) =>
  api.put(`/purchase-order/${id}/cancel`);

export const getPurchaseOrderSummary = () =>
  api.get("/purchase-order/summary");