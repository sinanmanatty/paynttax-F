import api from "../../api/api";

/** Mirrors backend schemas/inventory/purchaseReturnSchema.py :: PurchaseReturnItemTaxComponentCreate */
export interface PurchaseReturnItemTaxComponentCreate {
  tax_component_id?: number | null;
  component_name: string;
  component_code?: string | null;
  component_rate: number;
  component_amount: number;
  ledger_id?: number | null;
}

export interface PurchaseReturnItemCreate {
  return_unit_id?: number;
  product_id: number;
  product_name: string;
  product_code?: string;
  specification?: string;
  purchased_qty: number;
  qty: number;
  unit: string;
  rate: number;
  discount_pct: number;
  tax_id?: number | null;
  tax_pct: number;
  // Per-component tax breakdown, same convention as PurchaseItemCreate.
  components?: PurchaseReturnItemTaxComponentCreate[];
  batch_id?: number;
  /** Saved source PurchaseItem.id: lets the server take the saved line values and original discount share. */
  purchase_item_id?: number;
}

export interface PurchaseReturnCreate {
  idempotency_key?:    string;       // quantity returns: retry-safety key (server replays for same key + request)
  purchase_id?:        number;       // optional — manual supplier return has no purchase
  receipt_no?:         string;
  supplier_id:         number;
  employee_id?:        number;
  stock_location_id?:  number;
  return_date?:        string;
  tax_mode?:           string;
  /** CREDIT (payable adjustment) | CASH | BANK — drives which ledger the
   *  settlement leg posts to on the backend. */
  refund_method?:      string;
  // Specific Bank chosen when refund_method === "BANK" — same reasoning as
  // PurchaseCreate.bank_id.
  bank_id?:            number;
  discount_amount?:    number;
  adjustment_amount?:  number;
  generate_debit_note?: boolean;
  narration?:          string;
  // Immediate Posting workflow: "draft" -> document only, no stock.
  // "posted" (default) -> full posting workflow.
  status?:             "draft" | "posted";
  items:               PurchaseReturnItemCreate[];
}

export interface ReturnableItem {
  purchase_item_id?: number;
  entered_unit_id?: number | null;
  base_unit_id?: number | null;
  base_unit_name?: string | null;
  already_returned_base_qty?: string | number | null;
  returnable_base_qty?: string | number | null;
  batch_id?: number | null;
  // Saved source line + active-return amounts (get_returnable_items); used for the exact refund preview.
  discount_pct?: number;
  amount?: number;
  discount_amt?: number;
  tax_amt?: number;
  total?: number;
  header_discount_share?: number;
  returned_linked_qty?: number;
  returned_amount?: number;
  returned_discount_amt?: number;
  returned_tax_amt?: number;
  returned_total?: number;
  remaining_amount?: number;
  remaining_discount_amt?: number;
  remaining_tax_amt?: number;
  remaining_total?: number;
  product_id: number;
  product_name: string;
  product_code?: string;
  purchased_qty: number;
  already_returned_qty: number;
  returnable_qty: number | string;
  unit: string;
  rate: number;
  tax_id?: number | null;
  tax_pct: number;
  tracking_mode?: "quantity" | "serial" | "imei";
  entered_unit_name?: string | null;
  conversion_factor?: string | number | null;
  package_content_qty?: string | number | null;
  base_unit_cost?: string | number | null;
  base_qty?: string | number | null;
}

export interface ReturnableInventoryUnit {
  location_name?: string | null;
  id: number;
  product_id: number;
  product_name: string;
  product_code?: string | null;
  tracking_mode: "serial" | "imei";
  purchase_item_id: number;
  serial_number?: string | null;
  imei1?: string | null;
  imei2?: string | null;
  status: string;
  location_id: number | null;
}

export interface InventoryUnitPurchaseReturnCreate {
  purchase_id: number;
  inventory_unit_ids: number[];
  return_date?: string;
  refund_method?: string;
  bank_id?: number;
  generate_debit_note?: boolean;
  narration?: string;
  idempotency_key: string;
}

// ─── API calls ────────────────────────────────────────────────────────────────

export const getNextReturnNo = () => api.get("/purchase-return/next-no");

export const getReturnableItems = (purchaseId: number) =>
  api.get(`/purchase-return/returnable-items/${purchaseId}`);

export const getReturnableInventoryUnits = (purchaseId: number) =>
  api.get(`/purchase-return/returnable-units/${purchaseId}`);

export const createInventoryUnitPurchaseReturn = (data: InventoryUnitPurchaseReturnCreate) =>
  api.post("/purchase-return/inventory-units", data);

export const createPurchaseReturn = (data: PurchaseReturnCreate) =>
  api.post("/purchase-return", data);

export const updatePurchaseReturn = (id: number, data: PurchaseReturnCreate) =>
  api.put(`/purchase-return/${id}`, data);

export const getAllPurchaseReturns = () => api.get("/purchase-return");

export const getPurchaseReturnById = (id: number) =>
  api.get(`/purchase-return/${id}`);

// ─── Drafts ─────────────────────────────────────────────────────────────────

export const getPurchaseReturnDrafts = () => api.get("/purchase-return/drafts");

export const deleteDraftPurchaseReturn = (id: number) =>
  api.delete(`/purchase-return/${id}/draft`);
