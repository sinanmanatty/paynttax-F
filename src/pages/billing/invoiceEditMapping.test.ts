import { describe, expect, it } from "vitest";
import { mapInvoiceItemsForEdit } from "./invoiceEditMapping";

const line = (over: Record<string, unknown> = {}) => ({
  id: 51, product_id: 41, product_name: "Used Phone", product_code: "UP1",
  qty: 2, unit: "Nos", rate: 120, amount: 240, discount_pct: 5, discount_amt: 12,
  tax_id: 4, tax_pct: 18, tax_amt: 0, total: 0,
  batch_id: 7, batch_no: "B-7", tracking_mode: "quantity",
  unit_ids: [], selected_unit_ids: null,
  is_tax_on_margin: true, cost_basis: 110, taxable_base: 0,
  ...over,
});

describe("mapInvoiceItemsForEdit", () => {
  it("A/B/D: keeps line id, product, tax_id, batch, qty, rate, discount, frozen margin", () => {
    const [row] = mapInvoiceItemsForEdit({ status: "posted", items: [line() as any] });
    expect(row).toMatchObject({
      invoice_item_id: 51, product_id: 41, tax_id: 4, tax_pct: 18,
      batch_id: 7, batch_no: "B-7", qty: 2, rate: 120, discount_pct: 5,
      frozen_margin_snapshot: true, is_tax_on_margin: true, cost_basis: 110,
    });
  });

  it("C: keeps the saved serial/IMEI unit selection", () => {
    const [row] = mapInvoiceItemsForEdit({
      status: "posted",
      items: [line({ tracking_mode: "imei", selected_unit_ids: [11, 12], unit_ids: [11, 12], batch_id: null, batch_no: null }) as any],
    });
    expect(row.unit_ids).toEqual([11, 12]);
    expect(row.tracking_mode).toBe("imei");
    expect(row.batch_id).toBeNull();
  });

  it("falls back to sold unit_ids when the raw selection is absent", () => {
    const [row] = mapInvoiceItemsForEdit({ status: "posted", items: [line({ unit_ids: [9], selected_unit_ids: null }) as any] });
    expect(row.unit_ids).toEqual([9]);
  });

  it("normal line: no margin snapshot fabricated, tax_id kept", () => {
    const [row] = mapInvoiceItemsForEdit({
      status: "posted", items: [line({ is_tax_on_margin: false, cost_basis: null, batch_id: null, batch_no: null }) as any],
    });
    expect(row.is_tax_on_margin).toBe(false);
    expect(row.cost_basis).toBeNull();
    expect(row.tax_id).toBe(4);
    expect(row.batch_id).toBeNull();
  });

  it("draft: no frozen snapshot (re-resolves), ids still kept", () => {
    const [row] = mapInvoiceItemsForEdit({ status: "draft", items: [line() as any] });
    expect(row.frozen_margin_snapshot).toBeUndefined();
    expect(row.invoice_item_id).toBe(51);
    expect(row.batch_id).toBe(7);
  });

  it("missing values stay missing (never guessed)", () => {
    const [row] = mapInvoiceItemsForEdit({
      status: "posted",
      items: [{ id: 1, product_name: "X", qty: 1, unit: "Nos", rate: 1, amount: 1, discount_pct: 0, discount_amt: 0, tax_pct: 0, tax_amt: 0, total: 1 } as any],
    });
    expect(row.tax_id).toBeNull();
    expect(row.batch_id).toBeNull();
    expect(row.unit_ids).toEqual([]);
  });

  it("marks a draft discount that came from an offer, so a customer change can drop it", () => {
    const snapshot = { campaign_name: "Ten percent" };
    expect(mapInvoiceItemsForEdit({ status: "draft", items: [line({ promotion_snapshot: snapshot }) as any] })[0].offer_discount).toBe(true);
    expect(mapInvoiceItemsForEdit({ status: "draft", items: [line() as any] })[0].offer_discount).toBeUndefined();
    expect(mapInvoiceItemsForEdit({ status: "posted", items: [line({ promotion_snapshot: snapshot }) as any] })[0].offer_discount).toBeUndefined();
  });
});
