// @vitest-environment jsdom
// The real POS page with billing counters (2026-12-25). Without counters nothing changes: Pay opens the payment and
// the bill has no shift. With counters the cashier opens one first, and every bill carries that counter's shift.
// Only the HTTP client and the page frame are replaced.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const WATER = 1;
type Frame = {
  grid: { products: { id: number }[]; addToCart: (product: unknown) => void };
  sidebar: { cart: { id: number; qty: number }[]; onPayClick: () => void };
};
type Bill = { shift_id?: number; items: { product_id: number; qty: number }[] };

const page = vi.hoisted(() => ({ frame: null as unknown }));
const toast = vi.hoisted(() => vi.fn());
const server = vi.hoisted(() => ({ counters: [] as unknown[], current: null as unknown, bills: [] as Bill[], opened: [] as unknown[] }));

vi.mock("./pos/POSLayouts", () => {
  const Frame = (props: unknown) => { page.frame = props; return null; };
  return { POSWideLayout: Frame, POSStackedLayout: Frame };
});
vi.mock("../../context/PrintModalContext", () => ({ usePrintModal: () => ({ openPrintForm: () => undefined }) }));
vi.mock("../../components/print/PrinterTypeDialog", () => ({ default: () => null }));
vi.mock("react-hot-toast", () => ({ default: Object.assign(toast, { error: toast, success: toast }) }));
vi.mock("../../api/api", () => {
  const products = [{ id: 1, name: "Water", selling_price_exc_tax: 20, selling_price_inc_tax: 20, sale_tax_percent: 0,
    item_type: "product" }];
  const ok = (data: unknown) => Promise.resolve({ data });
  const shift = { id: 41, counter_id: 1, counter_name: "Counter 1", counter_code: "C1", status: "open",
    opened_by_name: "cashier1", opening_float: 500, running_expected_cash: 500, tenders: {} };
  const get = (url: string) => {
    if (url === "/product") return ok({ data: products });
    if (url === "/stock/report") return ok({ data: [{ product_id: 1, stock: 50 }] });
    if (url === "/employee/selection") return ok({ data: { employees: [{ id: 1, name: "Anu" }], employee_id: 1 } });
    if (url === "/batch/resolve-for-sale") return ok({ data: { requiresBatch: false, action: "none", batches: [] } });
    if (url === "/till/counters") return ok({ data: server.counters });
    if (url === "/till/current") return ok({ data: server.current });
    if (url.startsWith("/bundle/")) return Promise.reject({ response: { status: 404 } });
    return ok({ data: [] });
  };
  const post = (url: string, data: Bill) => {
    if (url === "/till/open") {
      server.opened.push(data);
      server.current = shift;
      return ok({ data: shift });
    }
    if (url !== "/sale") return ok({ data: [] });
    server.bills.push(data);
    return ok({ data: { id: 1, invoice_no: "T-1" } });
  };
  return { default: { get, post, put: post, patch: post, delete: post } };
});

import POS from "./pos";

const frame = () => page.frame as Frame;
const settle = () => act(async () => { for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r, 0)); });
const tap = async () => {
  await act(async () => { frame().grid.addToCart(frame().grid.products.find((p) => p.id === WATER)); });
  await settle();
};
const pay = async () => { await act(async () => { frame().sidebar.onPayClick(); }); await settle(); };
const click = async (name: RegExp | string) => {
  await act(async () => { fireEvent.click(screen.getByRole("button", { name })); });
  await settle();
};
const start = async () => {
  render(<MemoryRouter><POS /></MemoryRouter>);
  await settle();
};

beforeEach(() => {
  Object.assign(server, { counters: [], current: null, bills: [], opened: [] });
  toast.mockClear();
  localStorage.clear();
  window.matchMedia = vi.fn().mockImplementation((query) => ({ matches: false, media: query,
    addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(cleanup);

describe("a company without counters", () => {
  it("bills exactly as before: no counter dialog and no shift on the bill", async () => {
    await start();
    expect(screen.queryByRole("dialog", { name: "Open your counter" })).toBeNull();
    await tap();
    await pay();
    await click(/^Save$/);
    expect(server.bills).toHaveLength(1);
    expect(server.bills[0].shift_id).toBeUndefined();
  });
});

describe("a company with counters", () => {
  beforeEach(() => {
    server.counters = [{ id: 1, name: "Counter 1", code: "C1", branch_id: 1, branch_name: "Main", is_active: true,
      open_shift: null }];
  });

  it("asks to open a counter, and bills carry its shift", async () => {
    await start();
    expect(screen.getByRole("dialog", { name: "Open your counter" })).toBeTruthy();
    await click("Later");
    await tap();
    await pay();
    expect(toast).toHaveBeenCalledWith("Open your counter before billing.");
    expect(screen.queryByRole("button", { name: /^Save$/ })).toBeNull();

    const dialog = screen.getByRole("dialog", { name: "Open your counter" });
    fireEvent.change(within(dialog).getByLabelText("Cash in the drawer now"), { target: { value: "500" } });
    await act(async () => { fireEvent.click(within(dialog).getByRole("button", { name: "Open counter" })); });
    await settle();
    expect(server.opened).toEqual([{ counter_id: 1, opening_float: 500, notes: undefined }]);
    expect(screen.getByRole("button", { name: /C1 · Counter 1 · open/ })).toBeTruthy();

    await pay();
    await click(/^Save$/);
    expect(server.bills).toHaveLength(1);
    expect(server.bills[0].shift_id).toBe(41);
  });
});
