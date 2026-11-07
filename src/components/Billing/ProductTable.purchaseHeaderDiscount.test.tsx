// @vitest-environment jsdom
// ACC-06H2: a Purchase Invoice allocates its header trade discount to the lines BEFORE VAT (same rule and numbers
// as backend calc_purchase_tax_item_v2). headerDiscountBeforeTax=false (a saved legacy purchase) keeps the old math.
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

function renderTable(items: any[], headerDiscount: number, taxMode: "exclusive" | "inclusive", beforeTax = true) {
  const out: any = {};
  render(
    <ProductTable
      type="purchase"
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

describe("ProductTable Purchase header discount before VAT", () => {
  it("exclusive: VAT on the discounted value; totals are the pre-discount items total and sub total + D", async () => {
    const out = renderTable([line(1, 10, 100, 18)], 100, "exclusive");
    await waitFor(() => expect(out.tax).toBeCloseTo(162, 4));
    expect(out.taxable).toBeCloseTo(900, 4);
    expect(out.subTotal).toBeCloseTo(1000, 4);   // sum(net) + D
    expect(out.total).toBeCloseTo(1162, 4);      // page grand = 1162 - 100 = 1062 = backend grand_total
  });

  it("inclusive: header discount is a gross amount", async () => {
    const out = renderTable([line(1, 10, 118, 18)], 118, "inclusive");
    await waitFor(() => expect(out.tax).toBeCloseTo(162, 4));
    expect(out.subTotal).toBeCloseTo(900 + 118, 4);
    expect(out.total).toBeCloseTo(1062 + 118, 4);
  });

  it("mixed rates: proportional shares, each line taxed at its own rate", async () => {
    // A 100 @5%, B 200 @18%, D 30 -> shares 10 / 20 -> nets 90 / 180 -> tax 4.5 + 32.4
    const out = renderTable([line(1, 1, 100, 5), line(2, 1, 200, 18)], 30, "exclusive");
    await waitFor(() => expect(out.tax).toBeCloseTo(36.9, 4));
    expect(out.subTotal).toBeCloseTo(300, 4);
    expect(out.total).toBeCloseTo(306.9 + 30, 4);
  });

  it("line discount first, then the header share", async () => {
    // 10 x 100 less 10% = 900; D 90 -> 810; VAT 18% = 145.8
    const out = renderTable([line(1, 10, 100, 18, 10)], 90, "exclusive");
    await waitFor(() => expect(out.tax).toBeCloseTo(145.8, 4));
    expect(out.total).toBeCloseTo(810 + 145.8 + 90, 4);
  });

  it("legacy purchase (headerDiscountBeforeTax=false) keeps VAT on the pre-discount value", async () => {
    const out = renderTable([line(1, 10, 100, 18)], 100, "exclusive", false);
    await waitFor(() => expect(out.tax).toBeCloseTo(180, 4));
    expect(out.total).toBeCloseTo(1180, 4);
  });
});
