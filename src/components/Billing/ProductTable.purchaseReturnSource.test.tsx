// @vitest-environment jsdom
// ACC-06H1 final: a source-linked Purchase Return shows the SAME line tax / totals the server saves
// (saved source values x qty / purchased qty, final-quantity remainder, prior active returns), not qty x rate.
// The emitted rows carry purchase_item_id and survive the page's real payload mapping.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";

const products: Record<number, any> = {
  1: { id: 1, name: "Widget", item_type: "product", is_tax_on_margin: false, purchase_cost: 50 },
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
  getAllTaxComponents: () => Promise.resolve({ data: { data: [] } }),
}));
vi.mock("../../services/inventory/batchService", () => ({ getBatchByBarcode: () => Promise.resolve(null) }));

import ProductTable from "./ProductTable";
import type { PresetItem } from "./ProductTable";
import type { SourceLine } from "../../utils/purchaseReturnSourcePreview";
import { toReturnItemPayload } from "../../utils/purchaseReturnMapping";

afterEach(cleanup);

const source = (extra: Partial<SourceLine> & { purchase_item_id: number }): SourceLine => ({
  purchased_qty: 10, returned_linked_qty: 0, amount: 1000, discount_amt: 0, tax_amt: 180, total: 1180,
  header_discount_share: 0, returned_amount: 0, returned_discount_amt: 0, returned_tax_amt: 0, returned_total: 0,
  ...extra,
});

const preset = (purchase_item_id: number, qty: number, rate: number, dis_pct = 0): PresetItem => ({
  purchase_item_id, product_id: 1, product_name: "Widget", qty, initial_qty: qty, unit: "Nos", rate, tax_id: 7, tax_pct: 18, dis_pct,
});

function renderTable(presetItems: PresetItem[], sourceLines: SourceLine[] | undefined, taxMode: "exclusive" | "inclusive" = "exclusive") {
  const out: any = {};
  render(
    <ProductTable
      type="purchase_return"
      taxMode={taxMode}
      presetItems={presetItems}
      sourceLines={sourceLines}
      onTaxChange={(v) => (out.tax = v)}
      onSubTotalChange={(v) => (out.subTotal = v)}
      onTotalChange={(v) => (out.total = v)}
      onGetItems={(fn) => (out.getItems = fn)}
    />,
  );
  return out;
}

describe("ProductTable Purchase Return source-derived values", () => {
  it("partial return: tax and total are the proportional saved values", async () => {
    const out = renderTable([preset(1, 4, 100)], [source({ purchase_item_id: 1 })]);
    await waitFor(() => expect(out.total).toBeCloseTo(472, 4));
    expect(out.tax).toBeCloseTo(72, 4);
    expect(out.subTotal).toBeCloseTo(400, 4);
  });

  it("final return takes the rounding remainder left by earlier active returns", async () => {
    // 3 units, 2 already returned: saved 100 / 18 / 118, returned so far = r4(2/3 of each).
    const out = renderTable(
      [preset(1, 1, 33.3333)],
      [source({
        purchase_item_id: 1, purchased_qty: 3, returned_linked_qty: 2, amount: 100, tax_amt: 18, total: 118,
        returned_amount: 66.6667, returned_tax_amt: 12, returned_total: 78.6667,
      })],
    );
    await waitFor(() => expect(out.total).toBeCloseTo(39.3333, 4));
    expect(out.tax).toBeCloseTo(6, 4);
    expect(out.subTotal).toBeCloseTo(33.3333, 4);
  });

  it("tax-inclusive purchase with a line discount: saved discount is used once, tax is not recomputed", async () => {
    // 10 x 118 incl. 18%, 10% line discount: amount 1180, discount 118, tax 162, total 1062.
    const out = renderTable(
      [preset(1, 5, 118, 10)],
      [source({ purchase_item_id: 1, amount: 1180, discount_amt: 118, tax_amt: 162, total: 1062 })],
      "inclusive",
    );
    await waitFor(() => expect(out.total).toBeCloseTo(531, 4));
    expect(out.tax).toBeCloseTo(81, 4);
    expect(out.subTotal).toBeCloseTo(450, 4);
  });

  it("two purchase lines of the same product keep separate values and ids through the save payload", async () => {
    const out = renderTable(
      [preset(11, 2, 100), preset(12, 5, 200)],
      [
        source({ purchase_item_id: 11 }),                                            // 10 x 100 -> 2 units: 200 / 36 / 236
        source({ purchase_item_id: 12, purchased_qty: 5, amount: 1000, tax_amt: 180, total: 1180 }), // 5 x 200 -> all
      ],
    );
    await waitFor(() => expect(out.total).toBeCloseTo(236 + 1180, 4));
    const items = out.getItems();
    expect(items.map((i: any) => i.purchase_item_id)).toEqual([11, 12]);
    const payload = items.map(toReturnItemPayload);
    expect(payload.map((p: any) => [p.purchase_item_id, p.qty])).toEqual([[11, 2], [12, 5]]);
  });

  it("standalone return (no source lines) keeps the existing calculation and sends no purchase_item_id", async () => {
    const out = renderTable([{ ...preset(0, 3, 100), purchase_item_id: undefined }], undefined);
    await waitFor(() => expect(out.total).toBeCloseTo(354, 4));
    expect(out.getItems()[0].purchase_item_id).toBeUndefined();
    expect(toReturnItemPayload(out.getItems()[0]).purchase_item_id).toBeUndefined();
  });
});
