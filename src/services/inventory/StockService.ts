import api from "../../api/api";

export interface StockItem {
  product_id: number;
  code?: string;
  name: string;
  local_name?: string;
  specification?: string;
  description?: string;
  image_url?: string;
  category_id?: number;
  unit_id?: number;
  /** Issue 4 fix: real Unit Master short name (e.g. PCS, BOX, KG), now
   * returned by GET /stock (get_stock_report) alongside unit_id. */
  unit?: string;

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
  stock_location?: string;

  status: "IN STOCK" | "LOW STOCK" | "OUT OF STOCK";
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
  product_id: number;
  itemName: string;
  itemCode: string;
  barCode: string;
  category_id?: number;
  category: string;
  expiryDate: string;
  daysToExpiry: number;
  status: "Expired" | "Expiring Soon" | "OK";
  stock: number;
  cost: number;
  stockValue: number;
}

export const getStockReport = () => api.get("/stock/report");

export const getStockSummary = () => api.get("/stock/summary");

export const getProductLedger = (productId: number) =>
  api.get(`/stock/ledger/${productId}`);

export const getOpeningStockReport = () => api.get("/stock/opening-report");

export const getItemExpiryReport = () => api.get("/stock/expiry-report");
