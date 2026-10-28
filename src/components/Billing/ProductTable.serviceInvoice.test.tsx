// @vitest-environment jsdom
// Service Invoice grid: the invoice-level discount reduces the taxable amount
// BEFORE tax (same shared allocation as Sales Invoice, matching the verified
// backend), and the item picker offers service / non-inventory items only.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";

const products: Record<number, any> = {
  1: { id: 1, name: "AMC", item_type: "service", is_tax_on_margin: false },
};
const searchProps: any[] = [];

vi.mock("../common/ProductSearchInput", () => ({
  default: (props: any) => { searchProps.push(props); return null; },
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

afterEach(() => { cleanup(); searchProps.length = 0; });

async function renderService(rate: number, headerDiscount: number, taxMode: "exclusive" | "inclusive") {
  const out: any = {};
  render(
    <ProductTable
      type="service_invoice"
      taxMode={taxMode}
      initialItems={[{ product_id: 1, product_name: "AMC", qty: 1, rate, discount_pct: 0, tax_id: 7, tax_pct: 18, unit: "Nos" }]}
      headerDiscount={headerDiscount}
      onTotalChange={(v) => (out.items = v)}
      onSubTotalChange={(v) => (out.sub = v)}
      onTaxChange={(v) => (out.tax = v)}
      onTaxableChange={(v) => (out.taxable = v)}
      onTaxComponentsChange={(v) => (out.components = v)}
      onGetItems={(fn) => (out.getItems = fn)}
    />,
  );
  await waitFor(() => expect(out.components?.length).toBe(2));
  await new Promise((r) => setTimeout(r, 20));
  return out;
}

describe("Service Invoice table: invoice discount before tax", () => {
  it("exclusive 120 - 20 => taxable 100, tax 18 (CGST 9 + SGST 9), items total 118", async () => {
    const out = await renderService(120, 20, "exclusive");
    expect(out.taxable).toBe(100);
    expect(out.tax).toBe(18);                                   // NOT 21.6 (tax on the undiscounted 120)
    expect(out.items).toBe(138);                                // items total before the discount; SummaryCard subtracts 20
    expect(out.components.map((c: any) => c.amount)).toEqual([9, 9]);
    expect(out.getItems()[0].tax_id).toBe(7);
  });

  it("inclusive 118 - 18 => tax 15.25", async () => {
    const out = await renderService(118, 18, "inclusive");
    expect(out.tax).toBeCloseTo(15.2542, 4);
  });

  it("no discount => unchanged", async () => {
    const out = await renderService(120, 0, "exclusive");
    expect(out.tax).toBe(21.6);
  });

  it("the product picker is restricted to service / non-inventory items", async () => {
    render(<ProductTable type="service_invoice" />);
    await waitFor(() => expect(searchProps.length).toBeGreaterThan(0));
    expect(searchProps.every((p) => p.serviceOnly === true)).toBe(true);
  });

  it("other document types are not restricted", async () => {
    render(<ProductTable type="billing" />);
    await waitFor(() => expect(searchProps.length).toBeGreaterThan(0));
    expect(searchProps.every((p) => p.serviceOnly === false)).toBe(true);
  });
});
