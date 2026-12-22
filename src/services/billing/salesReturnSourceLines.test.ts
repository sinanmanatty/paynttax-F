import { describe, expect, it, vi } from "vitest";

vi.mock("./salesReturnService", () => ({
  getSalesReturnFromSource: vi.fn().mockResolvedValue({
    data: {
      data: {
        source_type: "invoice",
        source_id: 1,
        items: [
          { product_id: null, product_name: "Packaging Charge", qty: 1, rate: 10 },
          { product_id: 5, product_name: "Burger", qty: 1, rate: 100 },
        ],
      },
    },
  }),
}));

import { loadSalesReturnFromSource } from "./Mergesalesreturnsources ";

describe("sales return from an invoice with an additional charge", () => {
  it("leaves out lines without an item and names them", async () => {
    const loaded = await loadSalesReturnFromSource("invoice", 1);
    expect(loaded?.items.map((i) => i.product_name)).toEqual(["Burger"]);
    expect(loaded?.left_out_lines).toEqual(["Packaging Charge"]);
  });
});
