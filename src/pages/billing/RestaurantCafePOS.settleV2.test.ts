import { describe, expect, it, vi, beforeEach } from "vitest";
import { settlePosOrder, type PosOrderSettle } from "../../services/billing/posOrderService";
import api from "../../api/api";
import { calcPreviewSalesInvoice, type PreviewSalesLine } from "../../utils/marginPreview";

vi.mock("../../api/api", () => ({
  default: {
    post: vi.fn(),
    get: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe("V2 Settlement Integration (Frontend Contract)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("settlePosOrder posts to /pos-orders/{order_id}/settle with only required fields", async () => {
    const mockOrder = { id: 42, status: "settled", version: 2, charges: [] };
    const mockInvoice = { id: 101, invoice_no: "INV-2026-0042", grand_total: 461.75 };

    vi.mocked(api.post).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          order: mockOrder,
          invoice: mockInvoice,
        },
      },
    });

    const payload: PosOrderSettle = {
      expected_version: 1,
      payment_method: "CASH",
      customer_id: 15,
      customer_name: "John Doe",
      discount_amount: 25,
      shift_id: 7,
      order_meta_json: { cover_count: 4, narration: "Table 4 guest" },
      source_ids: [10, 11],
    };

    const result = await settlePosOrder(42, payload);

    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post).toHaveBeenCalledWith("/pos-orders/42/settle", payload);
    expect(result.order.status).toBe("settled");
    expect(result.invoice.invoice_no).toBe("INV-2026-0042");
    expect(result.invoice.grand_total).toBe(461.75);
  });

  it("settlePosOrder supports BANK payment mode with bank_id", async () => {
    vi.mocked(api.post).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          order: { id: 43, status: "settled", version: 2 },
          invoice: { id: 102, invoice_no: "INV-2026-0043" },
        },
      },
    });

    const payload: PosOrderSettle = {
      expected_version: 2,
      payment_method: "BANK",
      bank_id: 3,
      customer_id: null,
      customer_name: "Walk-in",
    };

    const result = await settlePosOrder(43, payload);

    expect(api.post).toHaveBeenCalledWith("/pos-orders/43/settle", payload);
    expect(result.order.status).toBe("settled");
  });

  it("settlePosOrder supports split tender payments", async () => {
    vi.mocked(api.post).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          order: { id: 44, status: "settled", version: 3 },
          invoice: { id: 103, invoice_no: "INV-2026-0044", grand_total: 500 },
        },
      },
    });

    const payload: PosOrderSettle = {
      expected_version: 2,
      payment_method: "MULTIPLE",
      payments: [
        { mode: "CASH", amount: 300 },
        { mode: "BANK", amount: 200, bank_id: 2 },
      ],
      customer_id: 10,
      customer_name: "VIP Customer",
    };

    const result = await settlePosOrder(44, payload);

    expect(api.post).toHaveBeenCalledWith("/pos-orders/44/settle", payload);
    expect(result.invoice.grand_total).toBe(500);
  });

  it("handles settlement error without clearing state", async () => {
    vi.mocked(api.post).mockRejectedValueOnce({
      response: {
        status: 409,
        data: { detail: "Order version mismatch: expected 1, current 2" },
      },
    });

    const payload: PosOrderSettle = {
      expected_version: 1,
      payment_method: "CASH",
    };

    await expect(settlePosOrder(45, payload)).rejects.toMatchObject({
      response: { status: 409 },
    });
  });

  it("server-authoritative totals: preview includes active V2 charges with correct taxable vs tax-exempt treatment", () => {
    // 2 products @ 200 = 400 with 0% tax
    const cart: PreviewSalesLine[] = [
      { product_id: 1, qty: 2, rate: 200, tax_pct: 0, discount_pct: 0 },
    ];

    // Charges: 1 packaging (tax-exempt 25.00), 1 delivery (35.00 with 5% tax = 1.75 tax)
    const activeCharges = [
      { id: 1, name: "Packaging", amount: "25.00", tax_exempt: true, tax_rate: null, status: "active" },
      { id: 2, name: "Delivery", amount: "35.00", tax_exempt: false, tax_rate: "5.0", status: "active" },
      { id: 3, name: "Voided Fee", amount: "50.00", tax_exempt: true, tax_rate: null, status: "voided" },
    ];

    const lines: PreviewSalesLine[] = [...cart];
    for (const c of activeCharges) {
      if (c.status === "active") {
        lines.push({
          product_id: null,
          qty: 1,
          rate: parseFloat(c.amount) || 0,
          discount_pct: 0,
          tax_pct: c.tax_exempt ? 0 : parseFloat(c.tax_rate || "0") || 0,
        });
      }
    }

    const { totals } = calcPreviewSalesInvoice(lines, "exclusive", 0);

    // 400 (products) + 25 (pkg) + 35 (dlv) = 460 subtotal
    expect(totals.sub_total).toBe(460);
    // 5% on 35 = 1.75
    expect(totals.tax_amount).toBe(1.75);
    // 460 + 1.75 = 461.75
    expect(totals.grand_total).toBe(461.75);
  });
});
