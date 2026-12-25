import { describe, expect, it } from "vitest";
import {
  companyNow, localBatchByBarcode, localBatchResolution, localBundleByBarcode, packListPrice, packNormalPrice,
  packOfferBase, removedComboRate, validBatchesForSale, type PosPack,
} from "./posPack";

const pack: PosPack = {
  generated_at: "", company_now: "", timezone: "Asia/Kolkata",
  product_prices: { 1: "10.000000", 2: "40", 3: "5" },
  list_prices: {
    enabled: true, on_date: "2026-12-25", walk_in: "walk_in", customers: { 9: "g1" },
    groups: {
      walk_in: { 1: { source: "default_price_list", price: "9.500000", engine_price: "9.500000", tax_inclusive: false } },
      g1: { 1: { source: "customer_price_list", price: "8.000000", engine_price: null, tax_inclusive: true,
        tax_converted: true } },
    },
  },
  offers: { campaigns: [], usage: [] },
};

const batch = (id: number, over: Record<string, unknown> = {}) => ({
  id, product_id: 1, batch_no: `B${id}`, quantity: 5, expiry_date: null, enable_expiry: true, barcode: `BC${id}`,
  ...over,
}) as any;

describe("POS pack prices", () => {
  it("reads the company's wall clock", () => {
    expect(companyNow("Asia/Kolkata", new Date("2026-12-25T20:00:00Z"))).toBe("2026-12-26T01:30:00");
  });

  it("gives the walk-in or the customer's list price, as the price-list answer", () => {
    expect(packListPrice(pack, 1)).toMatchObject({ source: "default_price_list" });
    expect(packListPrice(pack, 1, 9)).toMatchObject({ source: "customer_price_list" });
    expect(packListPrice(pack, 2)).toBeNull();
    expect(packListPrice({ ...pack, list_prices: { ...pack.list_prices, enabled: false } }, 1)).toBeNull();
  });

  it("works an offer out from a before-tax list price only, else from the product's own price", () => {
    expect(packOfferBase(pack, 1)).toBe(9.5);
    expect(packOfferBase(pack, 1, 9)).toBe(10);
    expect(packOfferBase(pack, 2)).toBe(40);
    expect(packOfferBase(null, 2)).toBeNull();
  });

  it("shows the list price when one applies", () => {
    expect(packNormalPrice(pack, 1)).toBe(9.5);
    expect(packNormalPrice(pack, 1, 9)).toBe(8);
    expect(packNormalPrice(pack, 3)).toBe(5);
  });

  it("shares a removed combo's price in proportion to the products' own prices", () => {
    const bundle = { id: 4, price: 45, items: [{ product_id: 1, qty: 1 }, { product_id: 2, qty: 1 }] } as any;
    expect(removedComboRate(pack, bundle, 1)).toBeCloseTo(9, 10);
    expect(removedComboRate(pack, bundle, 2)).toBeCloseTo(36, 10);
    expect(removedComboRate(pack, undefined, 1)).toBeNull();
  });
});

describe("batches without the server", () => {
  const today = "2026-12-25";
  const batches = [
    batch(1, { expiry_date: "2027-03-01" }), batch(2, { expiry_date: "2026-12-30" }), batch(3),
    batch(4, { expiry_date: "2026-12-24" }), batch(5, { product_id: 2 }), batch(6, { quantity: 0 }),
  ];

  it("lists what may be sold, first to expire first, less what offline bills took", () => {
    const valid = validBatchesForSale(batches, 1, new Map([[2, 5]]), today);
    expect(valid.map((b) => b.id)).toEqual([1, 3]);
    expect(validBatchesForSale(batches, 1, new Map([[1, 2]]), today).map((b) => [b.id, b.quantity]))
      .toEqual([[2, 5], [1, 3], [3, 5]]);
    expect(validBatchesForSale([batch(7, { expiry_date: "2026-01-01", enable_expiry: false })], 1, new Map(), today))
      .toHaveLength(1);
  });

  it("answers the batch question as the server does", () => {
    expect(localBatchResolution({ id: 9 }, batches, new Map(), today).action).toBe("none");
    expect(localBatchResolution({ id: 9, requires_batch: true }, batches, new Map(), today).action).toBe("block");
    expect(localBatchResolution({ id: 2 }, batches, new Map(), today).action).toBe("auto");
    expect(localBatchResolution({ id: 1 }, batches, new Map(), today).action).toBe("prompt");
  });

  it("finds a batch barcode, and says when it expired", () => {
    const found = localBatchByBarcode(" bc4 ", batches, [{ id: 1, name: "Biscuit", code: "P1" }], new Map(), today);
    expect(found).toMatchObject({ batch_id: 4, product_name: "Biscuit", product_code: "P1", isExpired: true, quantity: 5 });
    expect(() => localBatchByBarcode("nope", batches, [], new Map(), today)).toThrow("No batch found for this barcode");
    try {
      localBatchByBarcode("nope", batches, [], new Map(), today);
    } catch (error: any) {
      expect(error.response.status).toBe(404);
    }
  });
});

describe("combo barcodes without the server", () => {
  const bundle = (over: Record<string, unknown>) => ({ id: 4, name: "Combo", barcode: "CB-1", price: 45,
    is_active: true, start_at: "2026-12-20T00:00:00", end_at: "2026-12-31T23:59:59",
    items: [{ product_id: 1, qty: 1, id: 10 }], ...over }) as any;

  it("finds an active combo inside its dates", () => {
    expect(localBundleByBarcode("cb-1", [bundle({})], "2026-12-25T10:00:00"))
      .toEqual({ id: 4, name: "Combo", barcode: "CB-1", price: 45, items: [{ product_id: 1, qty: 1 }] });
  });

  it("does not find a stopped or out-of-date combo", () => {
    expect(() => localBundleByBarcode("CB-1", [bundle({ is_active: false })], "2026-12-25T10:00:00")).toThrow("Barcode Not Found");
    expect(() => localBundleByBarcode("CB-1", [bundle({})], "2027-01-01T00:00:00")).toThrow("Barcode Not Found");
    expect(() => localBundleByBarcode("CB-1", [bundle({ start_at: "2026-12-26 00:00:00" })], "2026-12-25T10:00:00"))
      .toThrow("Barcode Not Found");
  });
});
