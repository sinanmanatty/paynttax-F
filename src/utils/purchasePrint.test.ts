// Saved-purchase print snapshot: Save & Print and history reprint both build
// from this, so the financial summary comes only from persisted values.
import { describe, expect, it, vi } from "vitest";

// Party master lookups are covered in partyIdentityPrint.test.ts; keep these
// builder tests offline.
vi.mock("../services/creations/supplierService", () => ({
  getSupplierById: vi.fn(async () => ({ data: { data: {} } })),
}));
vi.mock("../services/creations/customerService", () => ({
  getCustomerById: vi.fn(async () => ({ data: {} })),
}));

vi.mock("./printCompanyProfile", () => ({
  createBasePrintSnapshot: async (over: Record<string, unknown>) => ({
    companyName: "Acme",
    companyAddress: "1 St",
    companyPhone: "9",
    trn: "T1",
    currencySymbol: "INR",
    country: "India",
    customerAddress: "",
    ...over,
  }),
}));

import { buildSavedPurchasePrintSnapshot, unwrapSavedPurchase } from "./purchasePrint";
import type { PurchaseOut } from "../services/inventory/purchaseService";

const item = (over: Record<string, unknown> = {}) => ({
  id: 1,
  product_id: 1,
  product_name: "Widget",
  product_code: "W1",
  specification: "blue",
  qty: 10,
  unit: "Nos",
  rate: 100,
  amount: 1000, // persisted qty x rate, before line discount / tax
  discount_pct: 10,
  discount_amt: 100,
  tax_pct: 18,
  tax_amt: 162,
  total: 1062, // persisted: (1000 - 100) + 162
  ...over,
});

const purchase = (over: Record<string, unknown> = {}) =>
  ({
    id: 1,
    admin_id: 1,
    purchase_no: "PINV-0090",
    purchase_date: "2026-10-01T00:00:00",
    supplier_id: 5,
    supplier_name: "Supplier Co",
    phone: "123",
    currency: "INR",
    tax_mode: "exclusive",
    payment_method: "CREDIT",
    sub_total: 900,
    tax_amount: 162,
    discount_amount: 0,
    adjustment_amount: 0,
    grand_total: 1062,
    narration: "",
    status: "posted",
    created_at: "2026-10-01T00:00:00",
    items: [item()],
    ...over,
  }) as unknown as PurchaseOut;

const foots = (s: {
  subtotal: number;
  taxAmount: number;
  discount: number;
  adjustment?: number;
  total: number;
}) =>
  Math.abs(s.subtotal + s.taxAmount - s.discount + (s.adjustment ?? 0) - s.total) < 0.005;

describe("buildSavedPurchasePrintSnapshot", () => {
  it("purchase with no discount: discount 0, summary unchanged", async () => {
    const s = await buildSavedPurchasePrintSnapshot(purchase());
    expect(s).toMatchObject({
      documentTitle: "Purchase Invoice",
      partyLabel: "Supplier",
      subtotal: 900,
      taxAmount: 162,
      discount: 0,
      total: 1062,
    });
    expect(foots(s)).toBe(true);
  });

  it("purchase with header discount prints the saved discount and the unchanged total", async () => {
    const s = await buildSavedPurchasePrintSnapshot(
      purchase({ discount_amount: 62, grand_total: 1000 }),
    );
    expect(s.discount).toBe(62);
    expect(s.total).toBe(1000);
    expect(foots(s)).toBe(true);
  });

  it("represents a positive rounding adjustment as saved", async () => {
    const s = await buildSavedPurchasePrintSnapshot(
      purchase({ adjustment_amount: 0.4, grand_total: 1062.4 }),
    );
    expect(s.adjustment).toBe(0.4);
    expect(foots(s)).toBe(true);
  });

  it("represents a negative rounding adjustment as saved", async () => {
    const s = await buildSavedPurchasePrintSnapshot(
      purchase({ adjustment_amount: -0.6, grand_total: 1061.4 }),
    );
    expect(s.adjustment).toBe(-0.6);
    expect(foots(s)).toBe(true);
  });

  it("discount + adjustment + tax all reconcile", async () => {
    const s = await buildSavedPurchasePrintSnapshot(
      purchase({ discount_amount: 62, adjustment_amount: -0.5, grand_total: 999.5 }),
    );
    expect(foots(s)).toBe(true);
  });

  it("uses the persisted line total, not qty x rate", async () => {
    const s = await buildSavedPurchasePrintSnapshot(purchase());
    expect(s.items[0].total).toBe(1062);
    expect(s.items[0].price).toBe(100);
    expect(s.items[0].qty).toBe(10);
  });

  it("falls back to the persisted amount when a line has no total", async () => {
    const s = await buildSavedPurchasePrintSnapshot(
      purchase({ items: [item({ total: undefined })] }),
    );
    expect(s.items[0].total).toBe(1000);
  });

  it("carries the saved narration as terms", async () => {
    const s = await buildSavedPurchasePrintSnapshot(purchase({ narration: "Net 30" }));
    expect(s.terms).toBe("Net 30");
  });

  it("is deterministic: the same saved purchase gives the same summary every time", async () => {
    const p = purchase({ discount_amount: 62, adjustment_amount: 0.4, grand_total: 1000.4 });
    const a = await buildSavedPurchasePrintSnapshot(p);
    const b = await buildSavedPurchasePrintSnapshot(p);
    expect(a).toEqual(b);
  });
});

describe("unwrapSavedPurchase (create/update API envelope)", () => {
  it("returns the persisted purchase from { data: { success, data } }", () => {
    const p = purchase();
    expect(unwrapSavedPurchase({ data: { success: true, data: p } })).toBe(p);
  });

  it("does not mistake the envelope itself for a purchase", () => {
    expect(unwrapSavedPurchase({ data: purchase() })).toBeNull();
  });

  it("returns null for missing, empty or malformed responses so the caller falls back", () => {
    for (const r of [undefined, null, {}, { data: {} }, { data: { data: {} } }, { data: { data: { purchase_no: "P1" } } }, { data: { data: { items: [] } } }]) {
      expect(unwrapSavedPurchase(r)).toBeNull();
    }
  });

  it("a valid persisted response yields the saved discount/adjustment/total, never form values", async () => {
    const saved = purchase({ discount_amount: 62, adjustment_amount: -0.5, grand_total: 999.5 });
    const unwrapped = unwrapSavedPurchase({ data: { success: true, data: saved } });
    expect(unwrapped).not.toBeNull();
    const s = await buildSavedPurchasePrintSnapshot(unwrapped!);
    expect(s).toMatchObject({ discount: 62, adjustment: -0.5, total: 999.5, taxAmount: 162 });
  });
});
