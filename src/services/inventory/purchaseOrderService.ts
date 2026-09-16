import api from "../../api/api";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface PurchaseOrderItemCreate {
  product_id: number;
  product_name: string;
  product_code?: string;
  qty: number;
  unit: string;
  rate: number;
  discount_pct: number;
  tax_id?: number | null;
  tax_pct: number;
  specification?: string;
  // Per-component tax breakdown (CGST/SGST/IGST/...) when the selected
  // Tax has Tax Components under it. Empty/omitted when it doesn't.
  components?: any[];
  reason?: string;
}

export interface PurchaseOrderCreate {
  supplier_id: number;
  order_date?: string;
  delivery_date?: string;
  employee_id?: number;
  stock_location_id?: number;
  // Optional -- if the tenant currency hasn't resolved client-side yet,
  // this is omitted and the backend resolves it (see
  // utils.countryConfig.resolve_tenant_currency) rather than a caller ever
  // sending a fake explicit currency.
  currency?: string;
  tax_mode: string;
  discount_amount?: number;
  adjustment_amount?: number;
  comment?: string;
  narration?: string;
  // Draft Management: "draft" -> document only. "pending" (default) -> final
  // (this module's existing terminal/active status value).
  status?: "draft" | "pending";
  items: PurchaseOrderItemCreate[];
}

// ─── API Calls ────────────────────────────────────────────────────────────────

export const getNextOrderNo = () => api.get("/purchase-order/next-no");

export const createPurchaseOrder = (data: PurchaseOrderCreate) =>
  api.post("/purchase-order", data);

export const getAllPurchaseOrders = () => api.get("/purchase-order");

export const getPurchaseOrderById = (id: number) =>
  api.get(`/purchase-order/${id}`);

export const updatePurchaseOrder = (
  id: number,
  data: Partial<PurchaseOrderCreate>,
) => api.put(`/purchase-order/${id}`, data);

export const cancelPurchaseOrder = (id: number) =>
  api.put(`/purchase-order/${id}/cancel`);

export const getPurchaseOrderSummary = () => api.get("/purchase-order/summary");

// ─── Drafts ─────────────────────────────────────────────────────────────────

export const getPurchaseOrderDrafts = () => api.get("/purchase-order/drafts");

export const deleteDraftPurchaseOrder = (id: number) =>
  api.delete(`/purchase-order/${id}/draft`);
