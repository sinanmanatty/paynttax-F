import { describe, expect, it } from "vitest";
import { mapStockItem } from "./StockReportPage";
import type { StockItem } from "../../services/inventory/StockService";

const item = (stock_location?: string | null): StockItem => ({
  product_id: 1,
  name: "Tracked product",
  purchase_cost: 10,
  selling_price_exc_tax: 12,
  selling_price_inc_tax: 12,
  min_selling_rate: 0,
  max_selling_rate: 0,
  margin_percent: 0,
  margin_amount: 0,
  stock: 3,
  stock_value: 30,
  min_stock_qty: 0,
  max_stock_qty: 0,
  reorder_level: 0,
  opening_stock_qty: 0,
  opening_stock_cost: 0,
  stock_location,
  status: "IN STOCK",
});

describe("stock report location attribution", () => {
  it("does not invent a location for warehouse-only or legacy stock", () => {
    expect(mapStockItem(item(null)).stockLocation).toBe("Location not recorded");
    expect(mapStockItem(item("")).stockLocation).toBe("Location not recorded");
  });

  it("preserves a recorded stock location", () => {
    expect(mapStockItem(item("IN Store")).stockLocation).toBe("IN Store");
  });
});
