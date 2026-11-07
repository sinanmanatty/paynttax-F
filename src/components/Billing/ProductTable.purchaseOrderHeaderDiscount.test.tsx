// @vitest-environment jsdom
// ACC-06H2B: a Purchase Order allocates its header trade discount to the lines BEFORE VAT exactly like a Purchase
// Invoice (same numbers as backend calc_purchase_lines_v2). headerDiscountBeforeTax=false (a legacy PO) keeps old math.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";

const products: Record<number, any> = {
  1: { id: 1, name: "Widget", item_type: "product", is_tax_on_margin: false, purchase_cost: 50 },
  2: { id: 2, name: "Gadget", item_type: "product", is_tax_on_margin: false, purchase_cost: 50 },
};

vi.mock("../common/ProductSearchInput", () => ({
  default: () => null,
  ensureSharedProducts: () => Promise.resolve(Object.values(products)),
  findProductByBarcode: () => undefined,
  findProductById: (id: number) => products[id],
}));
vi.mock("../common/useUnits", () => ({ useUnits: () => ({ units: [{ id: 1, name: "Nos" }] }) }));
vi.mock("../common/UnitSelect", () => ({ default: () => null }));
vi.mock("../../hooks/useBarcodeScanner", () => ({ useBarcodeScanner: () => undefined }));
vi.mock("../../services/creations/taxService", () => ({
  getAllTaxes: () => Promise.resolve({ data: { data: [] } }),
}));
vi.mock("../../services/creations/taxComponentService", () => ({
  getAllTaxComponents: () => Promise.resolve({ data: { data: [] } }),
}));
vi.mock("../../services/inventory/batchService", () => ({ getBatchByBarcode: () => Promise.resolve(null) }));

import ProductTable from "./ProductTable";

afterEach(cleanup);

const line = (product_id: number, qty: number, rate: number, tax_pct: number, discount_pct = 0) => ({
  product_id, product_name: products[product_id].name, qty, rate, discount_pct, tax_id: null, tax_pct, unit: "Nos",
});

function renderTable(type: "purchase" | "purchase_order", items: any[], headerDiscount: number,
  taxMode: "exclusive" | "inclusive", beforeTax = true) {
  const out: any = {};
  render(
    <ProductTable
      type={type}
      taxMode={taxMode}
      initialItems={items}
      headerDiscount={headerDiscount}
      headerDiscountBeforeTax={beforeTax}
      onTaxChange={(v) => (out.tax = v)}
      onSubTotalChange={(v) => (out.subTotal = v)}
      onTotalChange={(v) => (out.total = v)}
      onTaxableChange={(v) => (out.taxable = v)}
    />,
  );
  return out;
}

describe("ProductTable Purchase Order header discount before VAT", () => {
  it("exclusive: VAT on the discounted value, same figures as the Purchase Invoice screen", async () => {
    const out = renderTable("purchase_order", [line(1, 10, 100, 18)], 100, "exclusive");
    await waitFor(() => expect(out.tax).toBeCloseTo(162, 4));
    expect(out.taxable).toBeCloseTo(900, 4);
    expect(out.subTotal).toBeCloseTo(1000, 4);
    expect(out.total).toBeCloseTo(1162, 4);      // page grand = 1162 - 100 = 1062 = backend PO grand_total
  });

  it("inclusive: header discount is a gross amount", async () => {
    const out = renderTable("purchase_order", [line(1, 10, 118, 18)], 118, "inclusive");
    await waitFor(() => expect(out.tax).toBeCloseTo(162, 4));
    expect(out.subTotal).toBeCloseTo(900 + 118, 4);
    expect(out.total).toBeCloseTo(1062 + 118, 4);
  });

  it("mixed rates with a line discount match the Purchase Invoice table for identical inputs", async () => {
    const items = [line(1, 3, 71.17, 18, 10), line(2, 5, 33.33, 5)];
    const po = renderTable("purchase_order", items, 7.77, "exclusive");
    await waitFor(() => expect(po.tax).toBeGreaterThan(0));
    cleanup();
    const inv = renderTable("purchase", items, 7.77, "exclusive");
    await waitFor(() => expect(inv.tax).toBeGreaterThan(0));
    expect(po.tax).toBeCloseTo(inv.tax, 4);
    expect(po.subTotal).toBeCloseTo(inv.subTotal, 4);
    expect(po.total).toBeCloseTo(inv.total, 4);
  });

  it("legacy PO (headerDiscountBeforeTax=false) keeps VAT on the pre-discount value", async () => {
    const out = renderTable("purchase_order", [line(1, 10, 100, 18)], 100, "exclusive", false);
    await waitFor(() => expect(out.tax).toBeCloseTo(180, 4));
    expect(out.total).toBeCloseTo(1180, 4);
  });
});
