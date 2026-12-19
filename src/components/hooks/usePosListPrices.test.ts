// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useRef, useState } from "react";
import { previewPrice } from "../../services/billing/promotionSelection";

const mocks = vi.hoisted(() => ({ getInventoryFeatures: vi.fn(), resolvePrice: vi.fn() }));
vi.mock("../../services/inventory/uomV3Service", () => mocks);
import { usePosListPrices } from "./usePosListPrices";

type Line = Record<string, unknown>;
const WHOLESALE = { id: 3 }, RETAIL = { id: 6 }, PLAIN = { id: 5 }, INCLUSIVE = { id: 4 };
const lists: Record<number, { price: string; tax_inclusive: boolean }> = {
  3: { price: "9", tax_inclusive: false }, 6: { price: "8", tax_inclusive: false }, 4: { price: "9", tax_inclusive: true } };
let defaultPrice: string | null;
const answer = (q: { customer_id?: number }) => {
  const own = q.customer_id ? lists[q.customer_id] : undefined;
  const data = own ? { ...own, source: "customer_price_list" }
    : defaultPrice ? { price: defaultPrice, tax_inclusive: false, source: "default_price_list" }
      : { price: "10", tax_inclusive: false, source: "product_price" };
  return { data: { data } };
};
const biscuit: Line = { id: 21, line_key: "21::none", qty: 1, price: 10, rate: 10, selling_price_exc_tax: 10,
  selling_price_inc_tax: 11.2, tax_pct: 12 };
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

async function pos(initial: Line[] = []) {
  const { result } = renderHook(() => {
    const [cart, setCart] = useState<Line[]>(initial);
    const ref = useRef(cart);
    return { cart, ref, ...usePosListPrices(ref, setCart as never) };
  });
  await settle();
  return { prices: () => result.current.cart.map((i) => i.price), line: () => result.current.cart[0],
    act: async (fn: (h: typeof result.current) => void) => { act(() => fn(result.current)); await settle(); } };
}

beforeEach(() => {
  defaultPrice = null;
  mocks.getInventoryFeatures.mockResolvedValue({ data: { data: [{ feature: "PRICE_LISTS", effective: true }] } });
  mocks.resolvePrice.mockImplementation(async (q) => answer(q));
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("retail POS list prices", () => {
  it("prices items already in the cart again whenever the customer changes", async () => {
    const p = await pos([biscuit]);
    expect(p.prices()).toEqual([10]);
    await p.act((h) => h.changeCustomer(WHOLESALE));
    expect(p.line()).toMatchObject({ price: 9, rate: 9, price_source: "price_list" });
    await p.act((h) => h.changeCustomer(RETAIL));
    expect(p.prices()).toEqual([8]);
    await p.act((h) => h.changeCustomer(PLAIN));
    expect(p.line()).toMatchObject({ price: 10, rate: 10, price_source: undefined });
    await p.act((h) => h.changeCustomer(null));
    expect(p.prices()).toEqual([10]);
  });

  it("falls back to the default list, and ignores a list whose prices include tax", async () => {
    defaultPrice = "9.75";
    const p = await pos([biscuit]);
    expect(p.prices()).toEqual([9.75]);
    await p.act((h) => h.changeCustomer(WHOLESALE));
    await p.act((h) => h.changeCustomer(PLAIN));
    expect(p.prices()).toEqual([9.75]);
    await p.act((h) => h.changeCustomer(INCLUSIVE));
    expect(p.prices()).toEqual([10]);
  });

  it("calculates an offer from the price of the new customer", async () => {
    const p = await pos([biscuit]);
    const net = (customerPrice: number) => {   // the preview's normal_rate is the same list price (backend test)
      const shown = previewPrice(Number(p.line().price), 0, { applies: true, normal_rate: customerPrice, offer_percent: 10 } as never);
      expect(shown.rate).toBe(p.line().price);
      return shown.rate * (1 - shown.discount_pct / 100);
    };
    await p.act((h) => h.changeCustomer(WHOLESALE));
    expect(net(9)).toBeCloseTo(8.1, 6);
    await p.act((h) => h.changeCustomer(PLAIN));
    expect(net(10)).toBeCloseTo(9, 6);
  });

  it("keeps cashier, batch and combo prices", async () => {
    const own = [{ ...biscuit, price: 7, rate: 7, price_source: "manual" }, { ...biscuit, batch_id: 4, price: 6, rate: 6 },
      { ...biscuit, bundle_id: 2, price: 5, rate: 5 }];
    const p = await pos(own);
    await p.act((h) => h.changeCustomer(WHOLESALE));
    expect(p.prices()).toEqual([7, 6, 5]);
    expect(mocks.resolvePrice).not.toHaveBeenCalled();
  });

  it("shows the normal price while loading and ignores a late answer for an earlier customer", async () => {
    const p = await pos([biscuit]);
    await p.act((h) => h.changeCustomer(WHOLESALE));
    const waiting: (() => void)[] = [];
    mocks.resolvePrice.mockImplementation((q) => new Promise((resolve) => waiting.push(() => resolve(answer(q)))));
    await p.act((h) => h.changeCustomer(RETAIL));
    expect(p.prices()).toEqual([10]);
    await p.act((h) => h.changeCustomer(WHOLESALE));
    waiting[1](); await settle();
    waiting[0](); await settle();
    expect(p.prices()).toEqual([9]);
  });

  it("never changes a saved invoice on screen, nor a recalled sale", async () => {
    const p = await pos([{ ...biscuit, price: 9, rate: 9, price_source: "price_list" }]);
    mocks.resolvePrice.mockClear();
    await p.act((h) => h.trackSale(PLAIN));
    expect(mocks.resolvePrice).not.toHaveBeenCalled();
    await p.act((h) => h.trackSale(null, true));
    await p.act((h) => { h.changeCustomer(RETAIL); h.priceAll(); h.priceProduct(21); });
    expect(mocks.resolvePrice).not.toHaveBeenCalled();
  });
});
