import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./quotationService", () => ({ getQuotationById: vi.fn() }));
vi.mock("./invoiceService", () => ({ getInvoiceFromSource: vi.fn() }));

import { getQuotationById } from "./quotationService";
import { getInvoiceFromSource } from "./invoiceService";
import { mergeQuotationsIntoSalesOrder } from "./Mergequotations ";
import { loadInvoiceFromSource } from "./Mergeinvoicesources";

const quotation = (id: number, items: unknown[]) => ({
  data: { data: { id, quotation_no: `QT-${id}`, customer_id: 5, items } },
});

describe("pull flow keeps the Tax Master id", () => {
  beforeEach(() => vi.clearAllMocks());

  it("merging quotations into a sales order carries tax_id per line", async () => {
    (getQuotationById as any)
      .mockResolvedValueOnce(quotation(1, [
        { product_id: 1, product_name: "A", qty: 1, unit: "Nos", rate: 100, discount_pct: 0, tax_pct: 18, tax_id: 7 },
      ]))
      .mockResolvedValueOnce(quotation(2, [
        { product_id: 2, product_name: "B", qty: 2, unit: "Nos", rate: 50, discount_pct: 0, tax_pct: 0 },
      ]));

    const merged = await mergeQuotationsIntoSalesOrder([1, 2]);

    expect(merged?.items.map((i) => i.tax_id)).toEqual([7, null]);
    expect(merged?.items[0].tax_pct).toBe(18);
  });

  it("loading an invoice from a source document keeps tax_id", async () => {
    (getInvoiceFromSource as any).mockResolvedValue({
      data: {
        data: {
          customer_id: 5, source_type: "delivery_note", source_id: 9,
          items: [{ product_id: 1, product_name: "A", qty: 1, unit: "Nos", rate: 100, discount_pct: 0, tax_pct: 18, tax_id: 7 }],
        },
      },
    });

    const loaded = await loadInvoiceFromSource("delivery_note", 9);

    expect(loaded?.items[0].tax_id).toBe(7);
  });
});
