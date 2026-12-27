// @vitest-environment jsdom
// The real POS page with a cashier who is quicker than the server: the batch check of a tapped or scanned item is
// answered only after the next tap, scan, cart change or Pay. Only the HTTP client and the page frame are replaced.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const WATER = 1, BISCUIT = 2, MILK = 3;
type Line = { id: number; qty: number; price: number; line_key: string };
type Frame = {
  grid: { products: { id: number }[]; addToCart: (product: unknown) => void };
  header: { onScan: (value: string) => void };
  sidebar: { cart: Line[]; updateQty: (lineKey: string, type: string) => void; onPayClick: () => void;
    onHoldClick: () => void; onRecallClick: () => void; onSelectInvoice: (id: number) => void };
  actionRail: { onResetCart: () => void };
};
type Bill = { items: { product_id: number; qty: number; rate: number }[] };

const page = vi.hoisted(() => ({ frame: null as unknown }));
const toast = vi.hoisted(() => vi.fn());
const server = vi.hoisted(() => ({ waiting: [] as ((answered: boolean) => void)[], limits: [] as unknown[],
  listPrice: null as string | null, holdPrices: false, batch: null as unknown, bills: [] as Bill[] }));

vi.mock("./pos/POSLayouts", () => {
  const Frame = (props: unknown) => { page.frame = props; return null; };
  return { POSWideLayout: Frame, POSStackedLayout: Frame };
});
vi.mock("../../context/PrintModalContext", () => ({ usePrintModal: () => ({ openPrintForm: () => undefined }) }));
vi.mock("../../components/print/PrinterTypeDialog", () => ({ default: () => null }));
vi.mock("react-hot-toast", () => ({ default: Object.assign(toast, { error: toast, success: toast }) }));
vi.mock("../../api/api", () => {
  const products = [[1, "Water", 20], [2, "Biscuit", 10], [3, "Milk", 60]].map(([id, name, price]) => ({ id, name,
    selling_price_exc_tax: price, selling_price_inc_tax: price, sale_tax_percent: 0, item_type: "product" }));
  const ok = (data: unknown) => Promise.resolve({ data });
  // Not answered: the time limit of the request ran out, as axios reports it.
  const held = (data: unknown) => new Promise((resolve, reject) => {
    server.waiting.push((answered) => (answered ? resolve({ data }) : reject({ code: "ECONNABORTED" })));
  });
  const get = (url: string, config?: { timeout?: number }) => {
    if (/^\/(batch|bundle|pricing)\//.test(url)) server.limits.push(config?.timeout);
    if (url === "/product") return ok({ data: products });
    if (url === "/stock/report") return ok({ data: products.map((p) => ({ product_id: p.id, stock: 50 })) });
    if (url === "/inventory/feature-settings") return ok({ data: [{ feature: "PRICE_LISTS", effective: true }] });
    if (url === "/pricing/resolve") return (server.holdPrices ? held : ok)({ data: server.listPrice
      ? { price: server.listPrice, tax_inclusive: false, source: "default_price_list" }
      : { price: "0", tax_inclusive: false, source: "product_price" } });
    if (url === "/employee/selection") return ok({ data: { employees: [{ id: 1, name: "Anu" }], employee_id: 1 } });
    if (url === "/customer") return ok({ data: [{ id: 5, name: "Rahim" }] });
    if (url === "/batch/resolve-for-sale") return held({ data: { requiresBatch: false, action: "none", batches: [] } });
    if (url.startsWith("/batch/by-barcode")) return held({ data: server.batch });
    if (url.startsWith("/bundle/")) return Promise.reject({ response: { status: 404 } });
    return ok({ data: [] });
  };
  const post = (url: string, data: Bill) => {
    if (url !== "/sale") return ok({ data: [] });
    server.bills.push(data);
    return ok({ data: { id: 1, invoice_no: "T-1" } });
  };
  return { default: { get, post, put: post, patch: post, delete: post } };
});

import POS from "./pos";

const frame = () => page.frame as Frame;
const settle = () => act(async () => { for (let i = 0; i < 5; i += 1) await new Promise((r) => setTimeout(r, 0)); });
const tap = (id: number) => act(async () => { frame().grid.addToCart(frame().grid.products.find((p) => p.id === id)); });
const scan = (value: string) => act(async () => { frame().header.onScan(value); });
const press = (id: number, type: "inc" | "dec" | "remove") =>
  act(async () => { frame().sidebar.updateQty(frame().sidebar.cart.find((line) => line.id === id)!.line_key, type); });
/** The server answers everything that is still waiting, or (`false`) the time limit of those requests runs out. */
const answer = async (answered = true) => {
  await act(async () => { server.waiting.splice(0).forEach((send) => send(answered)); });
  await settle();
};
const cart = () => Object.fromEntries(frame().sidebar.cart.map((line) => [line.id, line.qty]));
const prices = () => frame().sidebar.cart.map((line) => line.price);
const click = async (name: RegExp) => {
  await act(async () => { fireEvent.click(screen.getByRole("button", { name })); });
  await settle();
};
const pay = async () => { await act(async () => { frame().sidebar.onPayClick(); }); await settle(); };
const saveButton = () => screen.queryByRole("button", { name: /^(Save|Loading)$/ });
const billed = () => server.bills.map((bill) => bill.items.map((line) => [line.product_id, line.qty, line.rate]));
const WAIT = "An item is still being added. Try again in a moment.";

beforeEach(async () => {
  Object.assign(server, { waiting: [], limits: [], listPrice: null, holdPrices: false, batch: null, bills: [] });
  toast.mockClear();
  window.matchMedia = vi.fn().mockImplementation((query) => ({ matches: false, media: query,
    addEventListener: () => undefined, removeEventListener: () => undefined }));
  render(<MemoryRouter><POS /></MemoryRouter>);
  await settle();
});
afterEach(cleanup);

describe("a cashier quicker than the server", () => {
  it("keeps both of two products tapped one after the other", async () => {
    await tap(BISCUIT);
    await tap(MILK);
    await answer();
    expect(cart()).toEqual({ [BISCUIT]: 1, [MILK]: 1 });
  });

  it("counts every tap on one product", async () => {
    for (let i = 0; i < 3; i += 1) await tap(WATER);
    await answer();
    expect(cart()).toEqual({ [WATER]: 3 });
  });

  it("keeps a quantity change and a removal made while an item is on its way", async () => {
    await tap(WATER);
    await answer();
    await tap(BISCUIT);
    await answer();
    await tap(MILK);
    await press(WATER, "inc");
    await press(BISCUIT, "remove");
    await answer();
    expect(cart()).toEqual({ [WATER]: 2, [MILK]: 1 });
  });

  it("keeps the items when list prices come in between", async () => {
    server.listPrice = "9";
    await tap(WATER);
    await tap(BISCUIT);
    await answer();
    await tap(MILK);
    await tap(WATER);
    await answer();
    expect(cart()).toEqual({ [WATER]: 2, [BISCUIT]: 1, [MILK]: 1 });
    expect(prices()).toEqual([9, 9, 9]);
  });

  it("counts every scan of one batch label, and stops at the stock of the batch", async () => {
    server.batch = { batch_id: 7, product_id: MILK, batch_no: "B7", expiry_date: null, quantity: 2, isExpired: false };
    for (let i = 0; i < 3; i += 1) await scan("LABEL-7");
    await answer();
    expect(cart()).toEqual({ [MILK]: 2 });
  });
});

describe("a sale with an item still on its way", () => {
  it("is not paid before the item is in the bill, so the next customer's bill starts empty", async () => {
    await tap(BISCUIT);
    await answer();
    await tap(MILK);
    await pay();
    expect(saveButton()).toBeNull();
    expect(toast).toHaveBeenCalledWith(WAIT, expect.anything());
    await answer();
    await pay();
    await click(/^Save$/);
    expect(billed()).toEqual([[[BISCUIT, 1, 10], [MILK, 1, 60]]]);
    await answer();
    expect(cart()).toEqual({});
  });

  it("is not paid before the list price of the item is known", async () => {
    Object.assign(server, { listPrice: "9", holdPrices: true });
    await tap(WATER);
    await answer();
    expect(prices()).toEqual([20]);
    await pay();
    expect(saveButton()).toBeNull();
    await answer();
    await pay();
    await click(/^Save$/);
    expect(billed()).toEqual([[[WATER, 1, 9]]]);
  });

  it("is not saved while the prices of a customer chosen at the payment are coming", async () => {
    await tap(WATER);
    await answer();
    await pay();
    Object.assign(server, { listPrice: "9", holdPrices: true });
    await click(/^CREDIT$/);
    await click(/Select Customer/);
    await click(/^Rahim$/);
    expect(saveButton()).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: /Save & Print/ })).toHaveProperty("disabled", true);
    await answer();
    await click(/^Save$/);
    expect(billed()).toEqual([[[WATER, 1, 9]]]);
  });

  it("is not held, replaced, cleared or left either", async () => {
    await tap(BISCUIT);
    await answer();
    await tap(MILK);
    await act(async () => { frame().sidebar.onHoldClick(); });
    await act(async () => { frame().sidebar.onRecallClick(); });
    await act(async () => { frame().actionRail.onResetCart(); });
    await act(async () => { frame().sidebar.onSelectInvoice(1); });
    expect(toast.mock.calls.map(([message]) => message)).toEqual([WAIT, WAIT, WAIT, WAIT]);
    expect(screen.queryByText("Hold Invoice")).toBeNull();
    expect(screen.queryByText("Hold List")).toBeNull();
    await answer();
    expect(cart()).toEqual({ [BISCUIT]: 1, [MILK]: 1 });
    await act(async () => { frame().actionRail.onResetCart(); });
    expect(cart()).toEqual({});
  });

  it("goes on without the item, and says so, when the server does not answer in time", async () => {
    await tap(BISCUIT);
    await answer();
    await tap(MILK);
    await scan("LABEL-7");
    await answer(false);
    expect(toast).toHaveBeenCalledWith("Could not check batch availability for Milk. Try again.");
    await pay();
    await click(/^Save$/);
    expect(billed()).toEqual([[[BISCUIT, 1, 10]]]);
    expect(server.limits.length).toBeGreaterThan(3);
    expect(server.limits.every((limit) => Number(limit) > 0)).toBe(true);
  });
});

describe("the customer of a finished sale", () => {
  const sidebar = () => page.frame as { sidebar: { selectedCustomer: { name: string } | null; onCustomerClick: () => void } };
  const chooseRahim = async () => {
    await act(async () => { sidebar().sidebar.onCustomerClick(); });
    await settle();
    await click(/Rahim/);
    expect(sidebar().sidebar.selectedCustomer?.name).toBe("Rahim");
  };

  it("is not carried to the next bill after a save", async () => {
    await chooseRahim();
    await tap(WATER);
    await answer();
    await pay();
    await act(async () => { fireEvent.click(saveButton()!); });
    await settle();
    expect(server.bills).toHaveLength(1);
    expect(cart()).toEqual({});
    expect(sidebar().sidebar.selectedCustomer).toBeNull();
  });
});
