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
