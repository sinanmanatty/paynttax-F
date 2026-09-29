// @vitest-environment jsdom
// Sales Return grid rows must show the SAME post-header-discount values the
// backend saves (2026-09-24) -- mirror of ProductTable.headerDiscount.
// test.tsx's Sales Invoice coverage, using the same shared calc
// architecture (calcRow/calcRowWithComponents -> calcSalesTaxLine /
// allocateHeaderDiscount in utils/taxCalculation.ts) via ProductTable's
// headerAlloc, extended to type="sales_return". Expected numbers below are
// confirmed against the backend
// (tests/integration/test_sales_return_header_discount_2026_09_24.py,
// tests 1 and 9 -- same scenario, same expected values, both green).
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

async function renderTable(items: any[], headerDiscount: number, taxMode: "exclusive" | "inclusive" = "exclusive") {
  const out: any = {};
  const utils = render(
    <ProductTable
      type="sales_return"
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

describe("ProductTable (Sales Return) preview matches backend saved values", () => {
  // backend test_1_normal_exclusive: value 120, header discount 20, GST 18%
  // -> taxable 100, tax 18, total 118 (NOT 120*1.18 - 20 = 121.60).
  it("A normal exclusive fresh line 120 - 20 => row tax 18, total 118", async () => {
    const { out, rows } = await renderTable([freshLine(1, 120)], 20);
    expect(rows[0].map(num)).toEqual(expect.arrayContaining([18, 118]));
    expect(rows[0].map(num)).not.toContain(21.6);
    expect(out.tax).toBe(18);
    expect(out.taxable).toBe(100);
  });

  // backend test_9_full_linked_margin_plus_fresh_line: the linked margin
  // line (cost 100, rate 120) is completely unaffected by the return's own
  // 10 header discount -- taxable 20 / tax 3.6, unchanged; the sibling
  // fresh line (rate 100) is the only eligible line, so it absorbs the
  // ENTIRE discount -- taxable 90 / tax 16.2.
  it("B linked margin line unaffected by return's own discount, fresh sibling absorbs it all", async () => {
    const { out, rows } = await renderTable([linkedMarginLine(2, 120, 100), freshLine(1, 100)], 10);
    expect(rows[0].map(num)).toEqual(expect.arrayContaining([3.6, 123.6]));
    expect(rows[1].map(num)).toEqual(expect.arrayContaining([16.2, 106.2]));
    expect(out.tax).toBeCloseTo(19.8, 4);
    expect(out.taxable).toBeCloseTo(110, 4);
  });
});
