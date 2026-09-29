// @vitest-environment jsdom
// Sales Invoice grid rows must display the SAME post-header-discount values
// the summary reports (shared calcSalesInvoiceLines allocation).
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";

const products: Record<number, any> = {
  1: { id: 1, name: "Normal", item_type: "product", is_tax_on_margin: false, purchase_cost: 50 },
  2: { id: 2, name: "Margin", item_type: "product", is_tax_on_margin: true, is_non_inventory: false, purchase_cost: 100 },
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
  getAllTaxes: () => Promise.resolve({ data: { data: [{ id: 7, tax_name: "GST 18", sales_rate: 18, purchase_rate: 18 }] } }),
}));
vi.mock("../../services/creations/taxComponentService", () => ({
  getAllTaxComponents: () => Promise.resolve({
    data: {
      data: [
        { id: 1, tax_id: 7, component_name: "CGST", sales_rate: 9, purchase_rate: 9, priority: 1 },
        { id: 2, tax_id: 7, component_name: "SGST", sales_rate: 9, purchase_rate: 9, priority: 2 },
      ],
    },
  }),
}));
vi.mock("../../services/inventory/batchService", () => ({ getBatchByBarcode: () => Promise.resolve(null) }));

import ProductTable from "./ProductTable";

afterEach(cleanup);

const item = (product_id: number, rate: number, qty = 1) => ({
  product_id, product_name: products[product_id].name, qty, rate, discount_pct: 0, tax_id: 7, tax_pct: 18, unit: "Nos",
});

async function renderTable(items: any[], headerDiscount: number, taxMode: "exclusive" | "inclusive" = "exclusive") {
  const out: any = {};
  const utils = render(
    <ProductTable
      type="billing"
      taxMode={taxMode}
      initialItems={items}
      headerDiscount={headerDiscount}
      onTaxChange={(v) => (out.tax = v)}
      onTaxableChange={(v) => (out.taxable = v)}
      onTaxComponentsChange={(v) => (out.components = v)}
      onGetItems={(fn) => (out.getItems = fn)}
    />,
  );
  // wait for tax components + shared product cache to load and rows to settle
  await waitFor(() => expect(out.components?.length).toBe(2));
  await new Promise((r) => setTimeout(r, 20));
  const rows = Array.from(utils.container.querySelectorAll("tbody tr")).map((tr) =>
    Array.from(tr.querySelectorAll("td")).map((td) => td.textContent?.trim() ?? ""),
  );
  return { out, rows };
}

const num = (s: string) => Number(String(s).replace(/,/g, ""));

describe("ProductTable rows show post-header-discount values", () => {
  it("A normal exclusive 120 - 20 => row tax 18, total 118, CGST/SGST 9", async () => {
    const { out, rows } = await renderTable([item(1, 120)], 20);
    expect(rows[0].map(num)).toEqual(expect.arrayContaining([18, 118]));
    expect(rows[0].map(num)).not.toContain(21.6);
    expect(out.tax).toBe(18);
    expect(out.taxable).toBe(100);
    const line = out.getItems()[0];
    expect(line.components.map((c: any) => c.component_amount)).toEqual([9, 9]);
  });

  it("B margin exclusive 120/100 - 20 => row tax 0, total 100", async () => {
    const { out, rows } = await renderTable([item(2, 120)], 20);
    expect(rows[0].map(num)).toEqual(expect.arrayContaining([0, 100]));
    expect(rows[0].map(num)).not.toContain(3.6);
    expect(out.tax).toBe(0);
    expect(out.taxable).toBe(0);
  });

  it("C mixed: each row matches its allocated calculation", async () => {
    const { out, rows } = await renderTable([item(1, 120), item(2, 120)], 20);
    // shares 10 / 10: normal 110 -> 19.80 / 129.80; margin 10 -> 1.80 / 111.80
    expect(rows[0].map(num)).toEqual(expect.arrayContaining([19.8, 129.8]));
    expect(rows[1].map(num)).toEqual(expect.arrayContaining([1.8, 111.8]));
    expect(out.tax).toBe(21.6);
    expect(out.taxable).toBe(120);
    const [a, b] = out.getItems();
    expect(a.components.map((c: any) => c.component_amount)).toEqual([9.9, 9.9]);
    expect(b.components.map((c: any) => c.component_amount)).toEqual([0.9, 0.9]);
  });

  it("D inclusive normal 118 - 18 => row tax 15.25, total 100", async () => {
    const { out, rows } = await renderTable([item(1, 118)], 18, "inclusive");
    expect(rows[0].map(num)).toEqual(expect.arrayContaining([15.25, 100]));
    expect(out.tax).toBeCloseTo(15.2542, 4);
  });

  it("no invoice discount => rows unchanged", async () => {
    const { out, rows } = await renderTable([item(1, 120)], 0);
    expect(rows[0].map(num)).toEqual(expect.arrayContaining([21.6, 141.6]));
    expect(out.tax).toBe(21.6);
  });
});
