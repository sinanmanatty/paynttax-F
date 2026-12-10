// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { listPriceFrom, listPriceSkippedFrom, usePriceListResolver } from "./usePriceListResolver";

const mocks = vi.hoisted(() => ({ getInventoryFeatures: vi.fn(), resolvePrice: vi.fn() }));
vi.mock("../../services/inventory/uomV3Service", () => mocks);

const on = { data: { data: [{ feature: "PRICE_LISTS", effective: true }] } };
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("listPriceFrom", () => {
  it("takes only a customer or default list whose tax basis matches the document", () => {
    expect(listPriceFrom({ source: "customer_price_list", price: "35", tax_inclusive: false }, "exclusive")).toEqual({ price: 35 });
    expect(listPriceFrom({ source: "default_price_list", price: "40", tax_inclusive: true }, "inclusive")).toEqual({ price: 40 });
    expect(listPriceFrom({ source: "customer_price_list", price: "35", tax_inclusive: true }, "exclusive")).toBeNull();
    expect(listPriceFrom({ source: "product_unit_price", price: "50", tax_inclusive: false }, "exclusive")).toBeNull();
    expect(listPriceFrom({ source: "product_price", price: "50", tax_inclusive: false }, "exclusive")).toBeNull();
    expect(listPriceFrom(null, "exclusive")).toBeNull();
  });
});

describe("listPriceSkippedFrom", () => {
  it("is true only for a customer or default list on the other tax basis", () => {
    expect(listPriceSkippedFrom({ source: "customer_price_list", price: "35", tax_inclusive: true }, "exclusive")).toBe(true);
    expect(listPriceSkippedFrom({ source: "default_price_list", price: "40", tax_inclusive: false }, "inclusive")).toBe(true);
    expect(listPriceSkippedFrom({ source: "customer_price_list", price: "35", tax_inclusive: false }, "exclusive")).toBe(false);
    expect(listPriceSkippedFrom({ source: "product_price", price: "50", tax_inclusive: true }, "exclusive")).toBe(false);
    expect(listPriceSkippedFrom(null, "exclusive")).toBe(false);
  });
});

describe("usePriceListResolver", () => {
  it("says a list was skipped when its tax basis differs", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(on);
    mocks.resolvePrice.mockResolvedValue({ data: { data: { source: "customer_price_list", price: "35", tax_inclusive: true } } });
    const { result } = renderHook(() => usePriceListResolver("3", "2026-11-18"));
    await waitFor(() => expect(result.current).toBeTypeOf("function"));
    await expect(result.current!({ product_id: 7, unit_id: 15, tax_mode: "exclusive" })).resolves.toEqual({ skipped: "tax_basis" });
  });

  it("gives no resolver while PRICE_LISTS is not effective", async () => {
    mocks.getInventoryFeatures.mockResolvedValue({ data: { data: [{ feature: "PRICE_LISTS", effective: false }] } });
    const { result } = renderHook(() => usePriceListResolver("3", "2026-11-18"));
    await waitFor(() => expect(mocks.getInventoryFeatures).toHaveBeenCalled());
    expect(result.current).toBeUndefined();
  });

  it("asks the server with the customer, date and tax mode", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(on);
    mocks.resolvePrice.mockResolvedValue({ data: { data: { source: "customer_price_list", price: "35", tax_inclusive: false } } });
    const { result } = renderHook(() => usePriceListResolver("3", "2026-11-18"));
    await waitFor(() => expect(result.current).toBeTypeOf("function"));
    await expect(result.current!({ product_id: 7, unit_id: 15, tax_mode: "exclusive" })).resolves.toEqual({ price: 35 });
    expect(mocks.resolvePrice).toHaveBeenCalledWith(expect.objectContaining({
      product_id: 7, unit_id: 15, tax_mode: "exclusive", customer_id: 3, on_date: "2026-11-18",
      convert_tax: true, list_type: "sales", qty: 1,
    }));
  });

  it("is off for a historical document", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(on);
    const { result } = renderHook(() => usePriceListResolver("3", null, true));
    await waitFor(() => expect(mocks.getInventoryFeatures).toHaveBeenCalled());
    expect(result.current).toBeUndefined();
  });
});
