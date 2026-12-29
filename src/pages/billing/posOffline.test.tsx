// @vitest-environment jsdom
// The real POS page losing the server after it opened (2026-12-25): items, batches, combos, price-list prices and
// product offers are answered from what the page kept while online. Only the HTTP client and the page frame are
// replaced.
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { useAuthStore } from "../../store/authStore";

const WATER = 1, BISCUIT = 2, MILK = 3, SOAP = 4;
type Line = { id: number; qty: number; price: number; discount_pct?: number; batch_id?: number; bundle_id?: number;
  line_key: string };
type Frame = {
  grid: { products: { id: number }[]; addToCart: (product: unknown) => void };
  header: { onScan: (value: string) => void };
  sidebar: { cart: Line[] };
};

const page = vi.hoisted(() => ({ frame: null as unknown }));
const toast = vi.hoisted(() => vi.fn());
const server = vi.hoisted(() => ({ down: false, asked: [] as string[] }));

vi.mock("./pos/POSLayouts", () => {
  const Frame = (props: unknown) => { page.frame = props; return null; };
  return { POSWideLayout: Frame, POSStackedLayout: Frame };
});
vi.mock("../../context/PrintModalContext", () => ({ usePrintModal: () => ({ openPrintForm: () => undefined }) }));
vi.mock("../../components/print/PrinterTypeDialog", () => ({ default: () => null }));
vi.mock("react-hot-toast", () => ({ default: Object.assign(toast, { error: toast, success: toast }) }));
// The HTTP client is replaced, so the page learns the server is gone from here.
vi.mock("../../offline/serverReach", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../offline/serverReach")>()),
  serverReachable: () => !server.down,
  outOfReach: () => Promise.resolve(server.down),
}));
vi.mock("../../api/api", () => {
  const products = [[1, "Water", 20], [2, "Biscuit", 10], [3, "Milk", 60], [4, "Soap", 40]].map(([id, name, price]) => ({
    id, name, selling_price_exc_tax: price, selling_price_inc_tax: price, sale_tax_percent: 0, item_type: "product",
    requires_batch: id === 3 }));
  const pack = {
    generated_at: "", company_now: "", timezone: "Asia/Kolkata",
    product_prices: { 1: "20", 2: "10", 3: "60", 4: "40" },
    list_prices: { enabled: true, walk_in: "walk_in", customers: {},
      groups: { walk_in: { 4: { source: "default_price_list", price: "36.000000", engine_price: "36.000000",
        tax_inclusive: false } } } },
    offers: { usage: [], campaigns: [{ id: 5, name: "TEST Xmas 20", promotion_type: "PRICE_DISCOUNT",
      scope: "SELECTED_PRODUCTS", start_at: "2020-01-01 00:00:00", end_at: "2099-12-31 23:59:59",
      default_discount_type: null, default_discount_value: null, default_max_qty_per_customer: null,
      return_note_available: false, discount_ledger_id: null,
      items: [{ id: 51, product_id: 2, discount_type: "PERCENTAGE", discount_value: 20, max_qty_per_customer: null }] }] },
  };
  const batches = [
    { id: 7, product_id: 3, batch_no: "B7", quantity: 3, expiry_date: "2099-01-01", enable_expiry: true, barcode: "LBL-7" },
    { id: 8, product_id: 3, batch_no: "B8", quantity: 2, expiry_date: "2020-01-01", enable_expiry: true, barcode: "LBL-8" },
  ];
  const bundles = [{ id: 4, name: "Tea Combo", barcode: "CB-4", price: 25, is_active: true,
    start_at: "2020-01-01T00:00:00", end_at: "2099-12-31T23:59:59",
    items: [{ id: 41, product_id: 1, qty: 1 }, { id: 42, product_id: 2, qty: 1 }] }];
  const ok = (data: unknown) => Promise.resolve({ data });
  const lost = () => Promise.reject(Object.assign(new Error("Network Error"), { code: "ERR_NETWORK", request: {} }));
  const get = (url: string) => {
    server.asked.push(url);
    if (server.down) return lost();
    if (url === "/product") return ok({ data: products });
    if (url === "/stock/report") return ok({ data: products.map((p) => ({ product_id: p.id, stock: 50 })) });
    if (url === "/inventory/feature-settings") return ok({ data: [{ feature: "PRICE_LISTS", effective: true }] });
    if (url === "/pricing/resolve") return ok({ data: { price: "0", tax_inclusive: false, source: "product_price" } });
    if (url === "/employee/selection") return ok({ data: { employees: [{ id: 1, name: "Anu" }], employee_id: 1 } });
    if (url === "/offline/pos-pack") return ok({ data: pack });
    if (url === "/batch") return ok({ data: batches });
    if (url === "/bundle") return ok({ data: bundles });
    if (url === "/batch/resolve-for-sale") return ok({ data: { requiresBatch: false, action: "none", batches: [] } });
    if (url.startsWith("/bundle/") || url.startsWith("/batch/by-barcode")) return Promise.reject({ response: { status: 404 } });
    return ok({ data: [] });
  };
  const post = () => (server.down ? lost() : ok({ data: [] }));
  return { default: { get, post, put: post, patch: post, delete: post } };
});

import POS from "./pos";

const frame = () => page.frame as Frame;
const settle = () => act(async () => { for (let i = 0; i < 5; i += 1) await new Promise((r) => setTimeout(r, 0)); });
/** Waits out the offer preview's pause before it asks (useOfferPreviews). */
const previewed = () => act(async () => { await new Promise((r) => setTimeout(r, 400)); });
const tap = async (id: number) => {
  await act(async () => { frame().grid.addToCart(frame().grid.products.find((p) => p.id === id)); });
  await settle();
};
const scan = async (value: string) => {
  await act(async () => { frame().header.onScan(value); });
  await settle();
};
const lines = () => frame().sidebar.cart;
const messages = () => toast.mock.calls.map((call) => String(call[0]));

beforeEach(async () => {
  Object.assign(server, { down: false, asked: [] });
  toast.mockClear();
  localStorage.setItem("user", JSON.stringify({ admin_id: 2, company_name: "Shop" }));
  useAuthStore.setState({ role: "admin" as never, userId: 2 });
  window.matchMedia = vi.fn().mockImplementation((query) => ({ matches: false, media: query,
    addEventListener: () => undefined, removeEventListener: () => undefined }));
  render(<MemoryRouter><POS /></MemoryRouter>);
  await settle();
  await settle();
  server.down = true;
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("POS without the server", () => {
  it("adds an item at its offer price", async () => {
    await tap(BISCUIT);
    await previewed();
    expect(lines().map((l) => [l.id, l.qty, l.price, l.discount_pct])).toEqual([[BISCUIT, 1, 10, 20]]);
    expect(server.asked).toContain("/batch/resolve-for-sale");
  });

  it("adds an item at its price-list price", async () => {
    await tap(SOAP);
    await previewed();
    expect(lines().map((l) => [l.id, l.price])).toEqual([[SOAP, 36]]);
  });

  it("picks the one batch that may be sold, never an expired one", async () => {
    await tap(MILK);
    expect(lines().map((l) => [l.id, l.batch_id])).toEqual([[MILK, 7]]);
    await scan("LBL-8");
    expect(lines()).toHaveLength(1);
    expect(messages()).toContain("Batch B8 expired on 2020-01-01. Expired stock cannot be sold offline.");
    await scan("lbl-7");
    expect(lines().map((l) => [l.id, l.qty, l.batch_id])).toEqual([[MILK, 2, 7]]);
  });

  it("adds a scanned combo at its combo price, without the product's own offer", async () => {
    await scan("CB-4");
    await previewed();
    expect(lines().map((l) => [l.id, l.bundle_id])).toEqual([[WATER, 4], [BISCUIT, 4]]);
    expect(lines().reduce((sum, l) => sum + l.price * l.qty * (1 - (l.discount_pct || 0) / 100), 0)).toBeCloseTo(25, 2);
    expect(messages().some((m) => /lookup failed/i.test(m))).toBe(false);
  });

  it("says a code nobody has is not found, as online", async () => {
    await scan("NOPE-1");
    expect(lines()).toHaveLength(0);
    expect(messages().some((m) => /lookup failed/i.test(m))).toBe(false);
  });
});
