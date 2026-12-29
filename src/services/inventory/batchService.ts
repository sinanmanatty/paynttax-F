import api from "../../api/api";

export interface Batch {
  id: number;
  product_id: number;
  location_id?: number | null;
  batch_no: string;
  pack_date?: string | null;
  enable_expiry: boolean;
  expiry_date?: string | null;
  barcode?: string | null;
  ean?: string | null;
  quantity: number;
  purchase_cost: number;
  margin_percent: number;
  margin_amount: number;
  tax_excl_rate: number;
  tax_incl_rate: number;
  msp: number;
}

export interface BatchCreatePayload {
  product_id: number;
  location_id?: number | null;
  batch_no: string;
  pack_date?: string | null;
  enable_expiry?: boolean;
  expiry_date?: string | null;
  barcode?: string | null;
  ean?: string | null;
  quantity?: number;
  purchase_cost?: number;
  margin_percent?: number;
  margin_amount?: number;
  tax_excl_rate?: number;
  tax_incl_rate?: number;
  msp?: number;
}

export const getBatches = (params: {
  product_id?: number;
  search?: string;
  in_stock_only?: boolean;
}) => api.get("/batch", { params });

export const createBatch = (payload: BatchCreatePayload) =>
  api.post("/batch", payload);

export interface ResolveBatchForSaleResponse {
  requiresBatch: boolean;
  // "none"  -> product isn't batch-tracked / no mandatory rule, proceed with no batch_id.
  // "auto"  -> exactly one valid (in-stock, non-expired) batch — batches[0] pre-selected.
  // "prompt"-> multiple valid batches — caller must show a picker.
  // "block" -> zero valid batches and requiresBatch is true — cannot sell.
  action: "none" | "auto" | "prompt" | "block";
  batches: Batch[];
}

/** `timeout` in milliseconds; 0 = no limit. */
export const resolveBatchForSale = (productId: number, timeout = 0) =>
  api.get<{ success: boolean; data: ResolveBatchForSaleResponse }>(
    "/batch/resolve-for-sale",
    { params: { product_id: productId }, timeout },
  );

export interface BatchByBarcodeResponse {
  batch_id: number;
  product_id: number;
  product_name: string | null;
  product_code: string | null;
  batch_no: string;
  pack_date: string | null;
  expiry_date: string | null;
  quantity: number;
  barcode: string | null;
  isExpired: boolean;
  /** Lot cost -- Tax-on-Margin preview only (backend re-resolves on save). */
  purchase_cost?: number;
  tax_excl_rate?: number;
  tax_incl_rate?: number;
  msp?: number;
}

// Batch-barcode scan lookup — a scanned code that identifies one exact
// batch (bypasses FEFO). 404s (via axios throwing) when no batch matches;
// callers should catch and fall through to the product-barcode+FEFO path.
export const getBatchByBarcode = (barcode: string, timeout = 0) =>
  api.get<{ success: boolean; data: BatchByBarcodeResponse }>(
    `/batch/by-barcode/${encodeURIComponent(barcode)}`,
    { timeout },
  );
