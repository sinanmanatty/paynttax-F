import { describe, expect, it } from "vitest";
import type { InventoryUnitDetail } from "../services/inventory/inventoryUnitService";
import { unitReportColumns, unitReportRows, unitStatusCounts } from "./unitReport";

const unit = (over: Partial<InventoryUnitDetail>) => ({
  id: 1, status: "sold", product: { id: 1, name: "Phone", tracking_mode: "imei", brand: "Acme" }, sale: null, ...over,
}) as InventoryUnitDetail;

describe("IMEI / serial report", () => {
  it("counts units per status in a fixed order", () => {
    expect(unitStatusCounts([{ status: "damaged" }, { status: "available" }, { status: "available" }]))
      .toEqual([["available", 2], ["damaged", 1]]);
  });

  it("fills every column from purchase to sale", () => {
    const [row] = unitReportRows([unit({
      imei1: "359999000000018",
      purchase: { id: 3, purchase_no: "PINV-1", supplier_id: 9, supplier_name: "Supplier", purchase_date: "2026-12-01T00:00:00" },
      sale: { invoice_id: 5, invoice_no: "INV-1", invoice_date: "2026-12-05", invoice_status: "posted", invoice_item_id: 7, rate: 10, customer_name: "Customer" },
    })]);
    expect(Object.keys(row)).toEqual(unitReportColumns.map((column) => column.key));
    expect(row).toMatchObject({ status: "Sold", supplier: "Supplier", purchase_date: "2026-12-01", invoice_no: "INV-1", customer: "Customer" });
  });
});
