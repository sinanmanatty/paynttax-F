import api from "../../api/api";
import type { InventoryUnitLine } from "../../components/Billing/NewInventoryUnitsModal";

export interface StockAdjustmentItemPayload {
  product_id: number;
  product_name: string;
  product_code?: string | null;
  adjustment_type_id?: number | null;
  quantity: number; // signed: positive = increase, negative = decrease
  entered_unit_id?: number;
  // UOM v3 S6: content per unit for an Editable / Variable unit (the server converts and validates).
  package_content_qty?: string;
  unit_cost: number;
  reason?: string | null;
  // Which batch this line applies to — optional unless the product has
  // requires_batch=true and the line's resolved effect is "out" (enforced
  // server-side in enforce_batch_required, stockAdjustmentRepository.py).
  batch_id?: number | null;
  // Serial/IMEI-tracked products only (backend: StockAdjustmentItemCreate).
  // Stock In -> NEW units to create; Stock Out -> exact AVAILABLE unit ids.
  units?: InventoryUnitLine[];
  unit_ids?: number[];
}

export interface StockAdjustmentPayload {
  idempotency_key?: string;
  reference_no?: string | null;
  stock_location_id?: number | null;
  employee_id?: number | null;
  adjustment_date?: string | null;
  narration?: string | null;
  items: StockAdjustmentItemPayload[];
}

export interface StockAdjustmentListRow {
  id: number;
  adjustmentNo: string;
  date: string;
  referenceNo: string;
  stockLocation: string;
  employeeName: string;
  amount: number;
  status?: string;
  itemCount: number;
  info?: { label: string; value: string | number | null | undefined }[];
  details?: Record<string, any>[];
}

export const getNextAdjustmentNo = () => api.get("/stock-adjustment/next-no");

export const createStockAdjustment = (payload: StockAdjustmentPayload) =>
  api.post("/stock-adjustment", payload);

export const cancelStockAdjustment = (id: number) => api.post(`/stock-adjustment/${id}/cancel`);

export const getStockAdjustments = () => api.get("/stock-adjustment");

export const getStockAdjustmentById = (id: number) => api.get(`/stock-adjustment/${id}`);
