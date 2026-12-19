import api from "../../api/api";

export const getSalesStockAvailability = (productId: number, locationId: number) =>
  api.get(`/stock/sales-availability/${productId}`, { params: { location_id: locationId } });

/** UOM v3 S4: display-only pack equivalents of the base-unit stock, worked out exactly by the server. */
export interface StockUnitEquivalent {
  unit_id: number;
  unit: string;
  factor: string;
  whole_packs: string;
  remainder_base_qty: string;
}

export interface StockItem {
  category_name?: string | null;
  unit_equivalents?: StockUnitEquivalent[];
  /** UOM v3 S9: stock outside non-sellable locations. */
  sellable_stock?: number | string;
  product_id: number;
  code?: string;
  barcode?: string | null;
  barcode_source?: string | null;
  name: string;
  local_name?: string;
  specification?: string;
  description?: string;
  image_url?: string;
  category_id?: number;
  unit_id?: number;
  base_unit_id?: number | null;
  /** Base-unit label for verified products; legacy display label otherwise. */
  unit?: string;
  item_type?: string;

  purchase_cost: number;
  selling_price_exc_tax: number;
  selling_price_inc_tax: number;
  min_selling_rate: number;
  max_selling_rate: number;
  margin_percent: number;
  margin_amount: number;

  sale_tax_percent?: number;
  purchase_tax_percent?: number;

  stock: number;
  stock_value: number;
  min_stock_qty: number;
  max_stock_qty: number;
  reorder_level: number;

  opening_stock_qty: number;
  opening_stock_cost: number;
  stock_location?: string | null;

  status: "IN STOCK" | "LOW STOCK" | "OUT OF STOCK";

  // Per-batch breakdown for this product (empty when the product has no
  // open batches — e.g. batch tracking never used for it). See Item Expiry
  // Report for the equivalent one-row-per-batch view across all products.
  batches?: StockBatchRow[];
}

export const stockUnitLabel = (item: Pick<StockItem, "unit" | "base_unit_id">): string =>
  item.unit?.trim() || (item.base_unit_id != null ? "Unit unavailable" : "Nos");

export interface StockBatchRow {
  batch_id: number;
  batchNo: string;
  packDate: string | null;
  expiryDate: string | null;
  quantity: number;
  warehouse: string;
}

export interface StockSummary {
  in_stock: number;
  low_stock: number;
  out_stock: number;
  total_stock_value: number;
}

export interface OpeningStockReportRow {
  id: number;
  product_id: number;
  itemName: string;
  itemCode: string;
  barCode: string;
  barcodeSource: string;
  category: string;
  sellingPrice: number;
  vat: number;
  stockLocation: string;
  unit: string;
  quantity: number;
  purchaseCost: number;
  openingValue: number;
  createdAt: string;
}

// Note: the document-style Stock Adjustment (header + line items, auto
// numbered) lives in services/inventory/stockAdjustmentService.ts.

export interface ItemExpiryRow {
  batch_id: number;
  product_id: number;
  itemName: string;
  itemCode: string;
  barCode: string;
  barcodeSource: string;
  category_id?: number;
  category: string;
  batchNo: string;
  packDate: string | null;
  expiryDate: string;
  daysToExpiry: number;
  status: "Expired" | "Expiring Soon" | "OK";
  stock: number;
  warehouse: string;
  cost: number;
  stockValue: number;
}

export const getStockReport = (locationId?: number | null) =>
  api.get("/stock/report", {
    params: locationId ? { location_id: locationId } : undefined,
  });

export const getStockSummary = () => api.get("/stock/summary");

export const getProductLedger = (productId: number) =>
  api.get(`/stock/ledger/${productId}`);

export const getOpeningStockReport = () => api.get("/stock/opening-report");

export const getItemExpiryReport = () => api.get("/stock/expiry-report");
