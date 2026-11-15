// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";

import { stockUnitLabel } from "../../services/inventory/StockService";
import { stockColumns as listColumns } from "../columns/stockColumns";
import { mapStockItem as mapList, mapStockMovement } from "./StockTableLayout";
import ReportExpandedDetails from "../reports/ReportExpandedDetails";
import {
  mapStockItem as mapReport, stockColumns as reportColumns, StockExpandedDetails,
} from "../../pages/reports/StockReportPage";

const stockItem = (unit, base_unit_id) => ({
  product_id: 7, name: "Rose Rice", code: "PO-0005", unit, base_unit_id,
  purchase_cost: 80, selling_price_exc_tax: 100, selling_price_inc_tax: 100,
  min_selling_rate: 0, max_selling_rate: 0, margin_percent: 0, margin_amount: 0,
  stock: 100, stock_value: 8000, min_stock_qty: 0, max_stock_qty: 0,
  reorder_level: 0, opening_stock_qty: 0, opening_stock_cost: 0,
  status: "IN STOCK", batches: [],
});

afterEach(cleanup);

describe("stock base-unit display", () => {
  it("shows global Kilogram across Stock List, Stock Info, Details and Stock Report", () => {
    const item = stockItem("KG", 12);
    const list = mapList(item);
    const stockCell = listColumns.find((column) => column.key === "stock").render(list);
    expect(renderToStaticMarkup(stockCell)).toContain("100 KG");
    expect(list.info.find((entry) => entry.label === "Opening Stock").value).toBe("0 KG");

    const movement = mapStockMovement({ qty: "100", unit_cost: "80", ref_type: "purchase" }, list);
    expect(movement).toMatchObject({ quantity: 100, unit: "KG", unitCost: 80 });
    render(<ReportExpandedDetails row={{ ...list, details: [movement] }} activeTab="details" onTabChange={() => {}} />);
    expect(screen.getByText("UNIT")).toBeTruthy();
    expect(screen.getByText("KG")).toBeTruthy();
    cleanup();

    const report = mapReport(item);
    expect(report.unit).toBe("KG");
    expect(renderToStaticMarkup(reportColumns.find((column) => column.key === "stock").render(report))).toContain("100 KG");
    render(<StockExpandedDetails row={report} />);
    expect(screen.getByText("100 KG")).toBeTruthy();
    expect(screen.getAllByText("0 KG").length).toBeGreaterThan(0);
  });

  it("preserves tenant units and cautious legacy fallback", () => {
    expect(stockUnitLabel(stockItem("Pcs", 21))).toBe("Pcs");
    expect(mapReport(stockItem("Pcs", 21)).unit).toBe("Pcs");
    const legacy = mapList(stockItem("", null));
    expect(legacy.unit).toBe("Nos");
    expect(mapStockMovement({ qty: 2 }, legacy).unit).toBe("Unverified");
    expect(stockUnitLabel(stockItem("", 12))).toBe("Unit unavailable");
  });
});
