import { describe, expect, it, vi } from "vitest";

vi.mock("./salesReturnService", () => ({
  getSalesReturnFromSource: vi.fn().mockResolvedValue({
    data: {
      data: {
        source_type: "invoice",
        source_id: 1,
        items: [
          { product_id: null, product_name: "Chef special", qty: 1, rate: 10, charge: null },
          { product_id: null, product_name: "Municipality Fee", qty: 0.5, remaining_qty: 0.5, rate: 7, tax_pct: 0, source_invoice_item_id: 31,
            charge: { accounting_treatment: "liability", total: 7, tax: 0, remaining_total: 3.5, remaining_tax: 0 } },
          { product_id: 5, product_name: "Burger", qty: 1, rate: 100 },
        ],
      },
    },
  }),
}));

import { loadSalesReturnFromSource } from "./Mergesalesreturnsources ";

describe("sales return from an invoice with lines that have no item", () => {
  it("offers the charges apart, unticked, and names what cannot be returned", async () => {
    const loaded = await loadSalesReturnFromSource("invoice", 1);
    expect(loaded?.items.map((i) => i.product_name)).toEqual(["Burger"]);
    expect(loaded?.charges).toMatchObject([{ source_invoice_item_id: 31, name: "Municipality Fee", liability: true, total: 7, remaining_qty: 0.5,
      remaining_total: 3.5, picked: false, amount: "" }]);
    expect(loaded?.left_out_lines).toEqual(["Chef special"]);
  });
});
