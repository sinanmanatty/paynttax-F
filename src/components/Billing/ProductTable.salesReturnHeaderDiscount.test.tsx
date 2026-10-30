// @vitest-environment jsdom
// Sales Return grid rows must show the SAME post-header-discount values the
// backend saves (2026-09-24) -- mirror of ProductTable.headerDiscount.
// test.tsx's Sales Invoice coverage, using the shared calc architecture.
// Fresh-line scenarios exercise component maths only; current invoice-backed
// returns require every line to identify its source invoice line.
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

const freshLine = (product_id: number, rate: number, qty = 1) => ({
  product_id, product_name: products[product_id].name, qty, rate, discount_pct: 0, tax_id: 7, tax_pct: 18, unit: "Nos",
});

// A LINKED return line reversing an original invoice line's frozen
// Tax-on-Margin snapshot -- source_invoice_item_id + is_tax_on_margin +
// cost_basis, the same fields the real reopen-a-return flow sends (see
// ProductTable's initialItems seeding). header_discount_per_unit stays 0 --
// the original invoice line carried no header-discount share of its own.
const linkedMarginLine = (product_id: number, rate: number, costBasis: number, qty = 1) => ({
  product_id, product_name: products[product_id].name, qty, rate, discount_pct: 0, tax_id: 7, tax_pct: 18, unit: "Nos",
  source_invoice_item_id: 501, is_tax_on_margin: true, cost_basis: costBasis, header_discount_per_unit: 0,
});

const linkedNormalLine = (product_id: number, rate: number) => ({
  ...freshLine(product_id, rate),
  source_invoice_item_id: 502,
  is_tax_on_margin: false,
  header_discount_per_unit: 0,
});

async function renderTable(items: any[], headerDiscount: number, taxMode: "exclusive" | "inclusive" = "exclusive") {
  const out: any = {};
  const utils = render(
    <ProductTable
      type="sales_return"
      taxMode={taxMode}
      initialItems={items}
      headerDiscount={headerDiscount}
      onTaxChange={(v) => (out.tax = v)}
      onSubTotalChange={(v) => (out.subTotal = v)}
      onTotalChange={(v) => (out.total = v)}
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

describe("ProductTable Sales Return financial preview", () => {
  // Component-only fresh-line arithmetic. Invoice-backed returns currently
  // require source line references and cannot submit this scenario.
  it("A normal exclusive fresh line 120 - 20 => row tax 18, total 118", async () => {
    const { out, rows } = await renderTable([freshLine(1, 120)], 20);
    expect(rows[0].map(num)).toEqual(expect.arrayContaining([18, 118]));
    expect(rows[0].map(num)).not.toContain(21.6);
    expect(out.tax).toBe(18);
    expect(out.taxable).toBe(100);
  });

  // Component-only mixed-line arithmetic. Current invoice-backed returns
  // reject the fresh sibling because it lacks an exact source invoice line.
  it("B linked margin line unaffected by return's own discount, fresh sibling absorbs it all", async () => {
    const { out, rows } = await renderTable([linkedMarginLine(2, 120, 100), freshLine(1, 100)], 10);
    expect(rows[0].map(num)).toEqual(expect.arrayContaining([3.6, 123.6]));
    expect(rows[1].map(num)).toEqual(expect.arrayContaining([16.2, 106.2]));
    expect(out.tax).toBeCloseTo(19.8, 4);
    expect(out.taxable).toBeCloseTo(110, 4);
  });

  it("keeps a plain invoice-linked line unchanged when a fresh line receives the new discount", async () => {
    const { out, rows } = await renderTable([linkedNormalLine(1, 120), freshLine(1, 100)], 10);
    expect(rows[0].map(num)).toEqual(expect.arrayContaining([21.6, 141.6]));
    expect(rows[1].map(num)).toEqual(expect.arrayContaining([16.2, 106.2]));
    expect(out.tax).toBeCloseTo(37.8, 4);
    expect(out.taxable).toBeCloseTo(210, 4);
  });

  it("keeps an all-linked return unchanged when no fresh discount base exists", async () => {
    const { out, rows } = await renderTable([linkedNormalLine(1, 120)], 10);
    expect(rows[0].map(num)).toEqual(expect.arrayContaining([21.6, 141.6]));
    expect(out.tax).toBeCloseTo(21.6, 4);
    expect(out.total).toBeCloseTo(141.6, 4);
  });

  it("preserves the source invoice's discount and tax without applying a second discount", async () => {
    const sourceLine = { ...linkedNormalLine(1, 120), header_discount_per_unit: 20 };
    const { out, rows } = await renderTable([sourceLine], 10);
    expect(rows[0].map(num)).toEqual(expect.arrayContaining([18, 118]));
    expect(out.tax).toBeCloseTo(18, 4);
    expect(out.taxable).toBeCloseTo(100, 4);
    expect(out.subTotal).toBeCloseTo(100, 4);
    expect(out.total).toBeCloseTo(118, 4);
  });
});
