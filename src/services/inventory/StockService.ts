import api from "../../api/api";

export interface StockItem {
  product_id:              number;
  code?:                   string;
  name:                    string;
  category_id?:            number;
  unit_id?:                number;

  purchase_cost:           number;
  selling_price_exc_tax:   number;
  selling_price_inc_tax:   number;
  min_selling_rate:        number;
  max_selling_rate:        number;
  margin_percent:          number;
  margin_amount:           number;

  sale_tax_id?:            number;
  purchase_tax_id?:        number;

  stock:                   number;
  stock_value:              number;
  min_stock_qty:             number;
  max_stock_qty:             number;
  reorder_level:             number;

  opening_stock_qty:         number;
  opening_stock_cost:         number;

  status:                     "IN STOCK" | "LOW STOCK" | "OUT OF STOCK";
}

export interface StockSummary {
  in_stock:          number;
  low_stock:         number;
  out_stock:         number;
  total_stock_value: number;
}

export const getStockReport = () =>
  api.get("/stock/report");

export const getStockSummary = () =>
  api.get("/stock/summary");

export const getProductLedger = (productId: number) =>
  api.get(`/stock/ledger/${productId}`);