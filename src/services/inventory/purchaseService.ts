import api from "../../api/api";
export const getPurchaseProductUnits = (productId: number) => api.get(`/product/${productId}/units`);
import type { InventoryUnitSummary } from "./inventoryUnitService";

// ─── Request Types ────────────────────────────────────────────────────────────

export interface PurchaseItemCreate {
  product_id: number;
  product_name: string;
  product_code?: string;
  qty: number;
  tracking_mode?: "quantity" | "serial" | "imei" | string;
  unit: string;
  purchase_unit_id?: number;
  package_content_qty?: string;
  rate: number;
  discount_pct: number;
  tax_id?: number | null;
  tax_pct: number;
  batch_id?: number;
  // One entry per physical unit received on this line -- required to
  // exactly match `qty` when the product is serial/imei tracked (Phase
  // 3B), ignored for quantity-tracked products. See
  // schemas/inventory/purchaseSchema.py::InventoryUnitLineIn.
  units?: { serial_number?: string; imei1?: string; imei2?: string }[];
}

export interface PurchaseCreate {
  // Retry-safety key for NEW purchases (server replays the same purchase for the same key + request).
  idempotency_key?: string;
  // Omitted / undefined -> Cash Purchase (server resolves to the
  // auto-created "Cash Purchase" sentinel supplier).
  supplier_id?: number;
  invoice_number?: string;
  invoice_date?: string;
  purchase_date?: string;
  purchase_order_id?: number;
  purchase_order_no?: string;
  // ACC-06J: set on a PO conversion so the server rejects an unclassified / invalid tax before any stock or GL write.
  require_tax_classification?: boolean;
  employee_id?: number;
  stock_location_id?: number;
  // Optional -- if the tenant currency hasn't resolved client-side yet,
  // this is omitted and the backend resolves it (see
  // utils.countryConfig.resolve_tenant_currency) rather than a caller ever
  // sending a fake explicit currency.
  currency?:          string;
  tax_mode:           string;
  payment_method:     string;
  // Specific Bank chosen when payment_method === "BANK" — required to
  // disambiguate which bank once an admin has 2+ (see
  // services/accounting/rules/_shared.py::bank_ledger on the backend).
  bank_id?:           number;
  discount_amount:    number;
  adjustment_amount:  number;
  narration?:         string;
  source_type?:       string;
  // UOM v3 S11: same-bill landed cost charges (net of tax). Sent only while the LANDED_COST feature is on.
  landed_costs?: { charge_type: string; basis: string; amount: string; description?: string | null }[];
  // Adjustment Entry ledger lines: each posts to its own ledger. adjustment_amount is their signed total.
  adjustment_lines?: { ledger_id: number; side: "DEBIT" | "CREDIT"; amount: string }[];
  source_id?:         number;
  source_no?:         string;
  payments?: {
    mode: string;
    amount: number;
    bank_id?: number | null;
  }[];
  // Immediate Posting workflow: "draft" -> document only, no stock/ledger.
  // "posted" (default) -> full posting workflow.
  status?:            "draft" | "posted";
  items:              PurchaseItemCreate[];
}

// ─── Response Types ───────────────────────────────────────────────────────────
// Used to type the data returned from GET /purchase

export interface PurchaseItemOut {
  id: number;
  product_id: number;
  product_name: string;
  product_code?: string;
  specification?: string | null;
  qty: number;
  unit: string;
  entered_unit_id?: number | null;
  conversion_factor?: number | null;
  base_qty?: number | null;
  package_content_qty?: number | null;
  base_unit_cost?: number | null;
  rate: number;
  amount: number;
  discount_pct: number;
  discount_amt: number;
  tax_pct: number;
  tax_amt: number;
  total: number;
  inventory_units?: InventoryUnitSummary[];
}

export interface PurchaseOut {
  id: number;
  admin_id: number;
  purchase_no: string;
  invoice_number?: string;
  invoice_date?: string;
  purchase_date?: string;
  purchase_order_id?: number;
  purchase_order_no?: string;
  supplier_id: number;
  supplier_name?: string;
  phone?: string;
  employee_id?: number;
  stock_location_id?: number;
  currency: string;
  tax_mode: string;
  /** null/undefined = legacy tax policy; 2 = header discount allocated before VAT (ACC-06H2). */
  tax_calc_version?: number | null;
  payment_method: string;
  bank_id?: number;
  sub_total: number;
  tax_amount: number;
  discount_amount: number;
  adjustment_amount: number;
  grand_total: number;
  narration?: string;
  status: string;
  has_inventory_units?: boolean;
  can_edit?: boolean;
  created_at: string;
  items: PurchaseItemOut[];
}

// ─── API Calls ────────────────────────────────────────────────────────────────

export const getNextPurchaseNo = () => api.get("/purchase/next-no");

export const createPurchase = (data: PurchaseCreate) =>
  api.post("/purchase", data);

export const updatePurchase = (id: number, data: PurchaseCreate) =>
  api.put(`/purchase/${id}`, data);

export const getAllPurchases = (params?: {
  supplier_id?: number;
  from_date?: string;
  to_date?: string;
}) => api.get("/purchase", { params });

export const getPurchaseById = (id: number) => api.get(`/purchase/${id}`);

export const cancelPurchase = (id: number) => api.put(`/purchase/${id}/cancel`);

export const getPurchaseFromPO = (po_id: number) =>
  api.get(`/purchase/from-po/${po_id}`);

export const getPurchaseSummary = () =>
  api.get("/purchase/summary");



export type PurchaseSourceType = "purchase_order" | "grn" | "purchase_quotation";

export const getPurchaseOrdersBySupplier = (supplier_id: number) =>
  api.get("/purchase-order", { params: { supplier_id } });

export const getGrnsBySupplier = (supplier_id: number) =>
  api.get("/grn", { params: { supplier_id } });

export const getPurchaseQuotationsBySupplier = (supplier_id: number) =>
  api.get("/purchase-quotation", { params: { supplier_id } });

export const getPurchaseFromSource = (
  source_type: PurchaseSourceType,
  source_id: number
) => api.get(`/purchase/from-source/${source_type}/${source_id}`);

// ─── Drafts ─────────────────────────────────────────────────────────────────

export const getPurchaseDrafts = () => api.get("/purchase/drafts");

export const deleteDraftPurchase = (id: number) =>
  api.delete(`/purchase/${id}/draft`);
