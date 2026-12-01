// Laundry pages render with the existing ERP shell and drive the Laundry API (T-UX smoke, T-IDEM-06,
// T-ORD-05c, T-CAT-18). The shell (Layout) is replaced by a passthrough so only Laundry code runs.
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-hot-toast", () => ({ default: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));
vi.mock("../../components/layout/Layout", () => ({ default: ({ children }: { children: unknown }) => <div>{children as never}</div> }));
vi.mock("../../components/common/Breadcrumb", () => ({ default: () => null }));
vi.mock("../../components/common/ModuleTabs", () => ({ default: () => null }));
vi.mock("../../utils/laundryPrint", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../utils/laundryPrint")>()),
  printLaundryReceipt: vi.fn(async () => true), printLaundryTags: vi.fn(async () => true),
  printTokenSlip: vi.fn(async () => true), printPaymentReceipt: vi.fn(async () => true),
}));
vi.mock("recharts", () => {
  const Pass = ({ children }: { children?: unknown }) => <div>{children as never}</div>;
  return { ResponsiveContainer: Pass, AreaChart: Pass, Area: () => null, BarChart: Pass, Bar: () => null, XAxis: () => null, YAxis: () => null, CartesianGrid: () => null, Tooltip: () => null };
});

const api = vi.hoisted(() => ({
  bootstrap: vi.fn(),
  preview: vi.fn(),
  confirm: vi.fn(),
  lookup: vi.fn(),
  orders: vi.fn(),
  order: vi.fn(),
  dashboard: vi.fn(),
  orderByKey: vi.fn(),
  printEvent: vi.fn(async () => null),
  report: vi.fn(),
  getSettings: vi.fn(),
  garments: vi.fn(),
  services: vi.fn(),
  prices: vi.fn(),
  addons: vi.fn(),
  patchOrder: vi.fn(),
  handover: vi.fn(),
  customerSummary: vi.fn(),
  savePrices: vi.fn(),
  saveService: vi.fn(),
  saveAddon: vi.fn(),
  saveSettings: vi.fn(),
  printPayload: vi.fn(),
  staff: vi.fn(async () => []),
  eligibleOffers: vi.fn(async () => []),
}));
vi.mock("../../services/laundry/laundryService", () => ({ laundryApi: api, newRequestKey: (p = "lo") => `${p}-key-1` }));
vi.mock("../../api/api", () => ({ default: { get: vi.fn(async (url: string) => ({ data: { data: url === "/branch" ? [{ id: 1, name: "MG Road" }, { id: 2, name: "Edappally" }] : [] } })) } }));

import LaundryNewOrderPage from "./LaundryNewOrderPage";
import LaundryOrdersPage from "./LaundryOrdersPage";
import LaundryOrderDetailPage from "./LaundryOrderDetailPage";
import LaundryDashboard from "./LaundryDashboard";
import LaundryMastersPage from "./LaundryMastersPage";
import LaundrySettingsPage from "./LaundrySettingsPage";
import LaundryReportsPage from "./LaundryReportsPage";
import { printLaundryTags } from "../../utils/laundryPrint";
import { useAuthStore } from "../../store/authStore";

const boot = {
  settings: { seeded: true, express_enabled: true, token_digits: 3 },
  branch_id: 1, company_country: "India", tokens_today: 4,
  garments: [{ id: 1, name: "Shirt", group_code: "men", default_service_id: 10, is_active: true }],
  services: [{ id: 10, name: "Wash & Iron", pricing_basis: "per_unit", is_active: true }],
  addons: [], prices: [{ service_id: 10, garment_type_id: 1, branch_id: null, rate: 40, is_active: true }],
  payment: { modes: [{ code: "CASH", label: "Cash", needs_bank: false }], banks: [] }, permissions: ["LAUNDRY_ORDER"],
};
const order = {
  id: 7, order_no: "LO-00007", token_no: 5, token_mode: "piece", token_display: "005", customer_name: "Sajjad", customer_mobile: "+919876543210",
  branch_name: "MG Road", status: "READY", is_cancelled: false, pieces_total: 1, pieces_ready: 1, pieces_delivered: 0,
  grand_total: 40, version: 2, tags_printed: false, received_at_local: "2026-11-27T11:00", promised_at_local: "2026-11-29T11:00",
  invoice: { invoice_no: "SRV-0001", paid: 0, balance: 40 },
  pieces: [{ id: 70, piece_seq: 1, tag_code: "LO00007-01", garment_label: "Shirt", status: "READY", conditions: [] }],
  lines: [{ id: 1, description: "Shirt · Wash & Iron", qty: 1, amount: 40 }], addons: [], events: [],
};

const board = {
  date: "2026-11-27", now_local: "2026-11-27T15:00", days: 7,
  orders_today: 3, pieces_in: 12, ready_for_pickup: 1, due_today: 2, late: 1, collections_today: 500,
  yesterday: { orders: 1, pieces: 12, collections: 750 },
  payment_split: { CASH: 300, UPI: 200, CARD: 0, BANK: 0, OTHER: 0 },
  outstanding: 40, outstanding_orders: 1, outstanding_delivered: 1,
  stages: { processing: 4, ready: 1, partially_delivered: 0, handed_over_today: 2, late: 1 },
  aging: { "0-7": 1 }, aging_amounts: { "0-7": 40 }, trend: [], top_services: [],
  overdue_list: [{ ...order, id: 8, order_no: "LO-00008", token_display: "008", status: "RECEIVED", overdue: true, promised_at_local: "2026-11-25T11:00", balance: 90 }],
  due_today_list: [], ready_list: [], recent: [{ ...order, balance: 40 }], tags_not_printed: 1,
};

beforeEach(() => {
  sessionStorage.clear();
  api.bootstrap.mockResolvedValue(boot);
  api.preview.mockResolvedValue({ lines: [{ client_ref: "x", amount: 40, piece_count: 1, rate: 40 }], pieces_total: 1, sub_total: 40, tax_amount: 6.1, grand_total: 40, tax_mode: "inclusive" });
  api.confirm.mockResolvedValue({ order: { ...order, token_display: "005" }, print: {} });
  api.lookup.mockResolvedValue({ kind: "mobile", orders: [], customers: [] });
  api.orders.mockResolvedValue({ total: 1, items: [order] });
  api.order.mockResolvedValue(order);
  api.dashboard.mockResolvedValue(board);
  api.report.mockResolvedValue({ rows: [{ date: "2026-11-27", orders: 3, collections: 500 }] });
  api.getSettings.mockResolvedValue({ seeded: true, tag_print_mode: "receipt_printer", tag_barcode: true, terms_text: "Neutral terms" });
  api.garments.mockResolvedValue(boot.garments);
  api.services.mockResolvedValue(boot.services);
  api.prices.mockResolvedValue([]);
  api.addons.mockResolvedValue([]);
});
afterEach(cleanup);

const at = (path: string, element: React.ReactElement, pattern = path) =>
  render(<MemoryRouter initialEntries={[path]}><Routes><Route path={pattern} element={element} /></Routes></MemoryRouter>);

describe("Laundry pages", () => {
  it("New Order: name is required for a new customer, then one confirm makes one order", async () => {
    at("/laundry/new", <LaundryNewOrderPage />);
    await screen.findByText("Shirt");
    fireEvent.click(screen.getByText("Shirt"));
    fireEvent.change(screen.getByPlaceholderText("Mobile number (F2)"), { target: { value: "9876543210" } });
    await waitFor(() => expect(api.preview).toHaveBeenCalled());
    const button = await screen.findByText("Save order (F9)");
    expect(screen.getByText("Customer name is required for a new customer.")).toBeTruthy();
    expect((button as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByPlaceholderText("Customer name"), { target: { value: "Sajjad" } });
    await waitFor(() => expect((screen.getByText("Save order (F9)") as HTMLButtonElement).disabled).toBe(false));
    await act(async () => {
      fireEvent.click(screen.getByText("Save order (F9)"));
      fireEvent.click(screen.getByText("Save order (F9)"));
    });
    await screen.findByText(/Saved: LO-00007/);
    expect(api.confirm).toHaveBeenCalledTimes(1);
    expect(api.confirm.mock.calls[0][0]).toMatchObject({ idempotency_key: "lo-key-1", customer: { name: "Sajjad", mobile: "9876543210" } });
  });

  it("New Order asks for setup when Laundry is not seeded", async () => {
    api.bootstrap.mockResolvedValue({ ...boot, settings: { seeded: false } });
    at("/laundry/new", <LaundryNewOrderPage />);
    expect(await screen.findByText(/Laundry is not set up yet/)).toBeTruthy();
  });

  it("Orders, Processing and Handover lists render orders", async () => {
    for (const mode of ["orders", "processing", "handover"] as const) {
      const view = at("/laundry/x", <LaundryOrdersPage mode={mode} />);
      expect(await screen.findAllByText("LO-00007")).toBeTruthy();
      view.unmount();
    }
  });

  it("Order detail shows pieces, balance and handover", async () => {
    at("/laundry/orders/7", <LaundryOrderDetailPage />, "/laundry/orders/:id");
    expect(await screen.findByText("LO00007-01")).toBeTruthy();
    expect(screen.getByText("Tags not printed")).toBeTruthy();
  });

  it("Dashboard, masters, settings and reports render", async () => {
    let view = at("/dashboard", <LaundryDashboard />);
    expect(await screen.findByText("Orders today")).toBeTruthy();
    view.unmount();
    view = at("/laundry/masters/garments", <LaundryMastersPage />, "/laundry/masters/:tab");
    expect(await screen.findByText("Add garment")).toBeTruthy();
    view.unmount();
    view = at("/laundry/settings", <LaundrySettingsPage />);
    expect(await screen.findByText(/may not be valid under consumer law/)).toBeTruthy();
    view.unmount();
    at("/laundry/reports", <LaundryReportsPage />);
    expect((await screen.findAllByText("Daily Orders & Collections")).length).toBeGreaterThan(0);
  });
});

describe("Laundry dashboard", () => {
  it("opens on the overdue queue, switches tabs and opens the trend for 30 days", async () => {
    at("/dashboard", <LaundryDashboard />);
    expect((await screen.findAllByText("Token 008")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("2 days late").length).toBeGreaterThan(0);
    expect(screen.getByRole("tab", { name: /Overdue/ }).getAttribute("aria-selected")).toBe("true");
    fireEvent.click(screen.getByRole("tab", { name: /Recent/ }));
    expect(screen.getAllByText("Token 005").length).toBeGreaterThan(0);
    expect(screen.queryByText("Token 008")).toBeNull();
    expect(api.dashboard).toHaveBeenLastCalledWith(null, 7);
    await act(async () => { fireEvent.click(screen.getByText("30 days")); });
    expect(api.dashboard).toHaveBeenLastCalledWith(null, 30);
  });

  it("compares with yesterday and keeps the last figures when a refresh fails", async () => {
    at("/dashboard", <LaundryDashboard />);
    expect(await screen.findByText("vs 1 yesterday")).toBeTruthy();
    expect(screen.getByText("vs 750.00 yesterday")).toBeTruthy();
    expect(screen.getByText("Pending payments")).toBeTruthy();
    expect(screen.getByText("1 order with a balance · 1 handed over")).toBeTruthy();
    api.dashboard.mockRejectedValueOnce(new Error("offline"));
    await act(async () => { fireEvent.click(screen.getByLabelText("Refresh")); });
    expect(screen.getByRole("alert").textContent).toContain("Showing the last loaded figures.");
    expect(screen.getByText("Orders today")).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByLabelText("Refresh")); });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("explains an older backend instead of crashing", async () => {
    api.dashboard.mockResolvedValue({ orders_today: 0 });
    at("/dashboard", <LaundryDashboard />);
    expect((await screen.findByRole("alert")).textContent).toContain("older version");
  });

  it("refreshes every minute and stops after leaving the page", async () => {
    vi.useFakeTimers();
    try {
      const view = at("/dashboard", <LaundryDashboard />);
      await act(async () => { await vi.advanceTimersByTimeAsync(0); });
      const first = api.dashboard.mock.calls.length;
      await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
      expect(api.dashboard.mock.calls.length).toBe(first + 1);
      view.unmount();
      await act(async () => { await vi.advanceTimersByTimeAsync(120_000); });
      expect(api.dashboard.mock.calls.length).toBe(first + 1);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Laundry v5 UI additions", () => {
  it("Price List: branch rates override the all-branch rate; clearing a branch rate switches it off", async () => {
    api.services.mockResolvedValue([{ id: 10, name: "Wash & Iron", pricing_basis: "per_unit", is_active: true }]);
    api.prices.mockResolvedValue([
      { service_id: 10, garment_type_id: 1, branch_id: null, rate: 40, is_active: true },
      { service_id: 10, garment_type_id: 1, branch_id: 2, rate: 45, is_active: true },
    ]);
    api.savePrices.mockImplementation(async (rows: unknown) => rows);
    at("/laundry/masters/price-list", <LaundryMastersPage />, "/laundry/masters/:tab");
    const select = await screen.findByLabelText("Price list branch");
    expect(((await screen.findByLabelText("Rate")) as HTMLInputElement).value).toBe("40");
    fireEvent.change(select, { target: { value: "2" } });
    const cell = screen.getByLabelText("Rate") as HTMLInputElement;
    expect(cell.value).toBe("45");
    expect(cell.placeholder).toBe("40");
    fireEvent.change(cell, { target: { value: "" } });
    await act(async () => { fireEvent.click(screen.getByText("Save prices")); });
    expect(api.savePrices).toHaveBeenCalledWith([{ service_id: 10, garment_type_id: 1, branch_id: 2, rate: 45, is_active: false }]);
  });

  it("Order detail: piece notes are edited after confirmation through PATCH (no lines or prices)", async () => {
    api.patchOrder.mockResolvedValue(order);
    at("/laundry/orders/7", <LaundryOrderDetailPage />, "/laundry/orders/:id");
    fireEvent.click(await screen.findByText("Edit notes"));
    fireEvent.change(screen.getByPlaceholderText("Colour"), { target: { value: "blue" } });
    fireEvent.change(screen.getByLabelText("Condition"), { target: { value: "stain" } });
    fireEvent.change(screen.getByLabelText("Location"), { target: { value: "collar" } });
    await act(async () => { fireEvent.click(screen.getByText("Save")); });
    expect(api.patchOrder).toHaveBeenCalledWith(7, { version: 2, pieces: [{ id: 70, colour: "blue", conditions: [{ type: "stain", location: "collar" }] }] });
  });

  it("Collect all ready: one handover (with its own payment) per order", async () => {
    api.lookup.mockResolvedValue({ kind: "mobile", orders: [], customers: [{ id: 3, name: "Sajjad", mobile: "+919876543210", pending_orders: 2, ready_orders: 2, balance: 70 }] });
    api.customerSummary.mockResolvedValue({ orders: [
      { id: 7, order_no: "LO-00007", token_display: "005", pieces_ready: 1, status: "READY", balance: 40 },
      { id: 8, order_no: "LO-00008", token_display: "006", pieces_ready: 1, status: "READY", balance: 30 },
    ] });
    api.order.mockImplementation(async (id: number) => ({ ...order, id, order_no: `LO-0000${id}`, invoice: { balance: id === 7 ? 40 : 30 },
      pieces: [{ id: id * 10, status: "READY" }] }));
    api.handover.mockResolvedValue({ order });
    at("/laundry/handover", <LaundryOrdersPage mode="handover" />);
    fireEvent.change(screen.getByPlaceholderText("Mobile / token / order no. / tag / QR"), { target: { value: "9876543210" } });
    await act(async () => { fireEvent.click(screen.getByText("Search")); });
    fireEvent.click(await screen.findByText("Collect all ready"));
    await screen.findByText(/LO-00008 · token 006/);
    await act(async () => { fireEvent.click(await screen.findByText("Hand over all (2 orders)")); });
    expect(api.handover).toHaveBeenCalledTimes(2);
    expect(api.handover.mock.calls[0][1]).toMatchObject({ garment_ids: [70], payment: { method: "CASH", amount: 40 } });
    expect(api.handover.mock.calls[1][1]).toMatchObject({ garment_ids: [80], payment: { method: "CASH", amount: 30 } });
  });
});

describe("Laundry Masters: Services and Add-ons", () => {
  it("creates a per-kg service, validates input, edits and deactivates", async () => {
    api.services.mockResolvedValue([{ id: 10, code: "WI", name: "Wash & Iron", pricing_basis: "per_unit", tat_hours: 48, min_kg: null, is_active: true }]);
    api.saveService.mockResolvedValue({});
    at("/laundry/masters/services", <LaundryMastersPage />, "/laundry/masters/:tab");
    fireEvent.click(await screen.findByText("Create Service"));
    fireEvent.click(screen.getByText("Save"));
    expect(api.saveService).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Service code"), { target: { value: "wf" } });
    fireEvent.change(screen.getByLabelText("Service name"), { target: { value: "Wash & Fold" } });
    fireEvent.change(screen.getByLabelText("Pricing"), { target: { value: "per_kg" } });
    fireEvent.change(screen.getByLabelText("Turnaround hours"), { target: { value: "0" } });
    fireEvent.click(screen.getByText("Save"));
    expect(api.saveService).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Turnaround hours"), { target: { value: "24" } });
    fireEvent.change(screen.getByLabelText("Minimum kg"), { target: { value: "3" } });
    await act(async () => { fireEvent.click(screen.getByText("Save")); });
    expect(api.saveService).toHaveBeenLastCalledWith(
      { code: "wf", name: "Wash & Fold", pricing_basis: "per_kg", tat_hours: 24, min_kg: 3, is_active: true, tax_id: null }, undefined);
    fireEvent.click(screen.getByText("Edit"));
    fireEvent.change(screen.getByLabelText("Turnaround hours"), { target: { value: "36" } });
    await act(async () => { fireEvent.click(screen.getByText("Save")); });
    expect(api.saveService).toHaveBeenLastCalledWith(
      { code: "WI", name: "Wash & Iron", pricing_basis: "per_unit", tat_hours: 36, min_kg: null, is_active: true }, 10);
    await act(async () => { fireEvent.click(screen.getByLabelText("Active Wash & Iron")); });
    expect(api.saveService).toHaveBeenLastCalledWith({ is_active: false }, 10);
  });

  it("creates an add-on, rejects a negative rate, edits and deactivates", async () => {
    api.addons.mockResolvedValue([{ id: 4, name: "Starch", charge_basis: "per_piece", rate: 5, is_active: true }]);
    api.saveAddon.mockResolvedValue({});
    at("/laundry/masters/addons", <LaundryMastersPage />, "/laundry/masters/:tab");
    fireEvent.click(await screen.findByText("Create Add-on"));
    fireEvent.change(screen.getByLabelText("Add-on name"), { target: { value: "Special Handling" } });
    fireEvent.change(screen.getByLabelText("Add-on rate"), { target: { value: "-2" } });
    fireEvent.click(screen.getByText("Save"));
    expect(api.saveAddon).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Add-on rate"), { target: { value: "25" } });
    fireEvent.change(screen.getByLabelText("Charge"), { target: { value: "per_order" } });
    await act(async () => { fireEvent.click(screen.getByText("Save")); });
    expect(api.saveAddon).toHaveBeenLastCalledWith(
      { name: "Special Handling", charge_basis: "per_order", rate: 25, is_active: true, tax_id: null }, undefined);
    fireEvent.click(await screen.findByText("Edit"));
    fireEvent.change(screen.getByLabelText("Add-on rate"), { target: { value: "6" } });
    await act(async () => { fireEvent.click(screen.getByText("Save")); });
    expect(api.saveAddon).toHaveBeenLastCalledWith({ name: "Starch", charge_basis: "per_piece", rate: 6, is_active: true }, 4);
    await act(async () => { fireEvent.click(screen.getByLabelText("Active Starch")); });
    expect(api.saveAddon).toHaveBeenLastCalledWith({ is_active: false }, 4);
  });
});

describe("Laundry token printing modes", () => {
  beforeEach(() => useAuthStore.setState({ role: "admin", permissions: ["LAUNDRY_ORDER", "LAUNDRY_PROCESS", "LAUNDRY_DELIVERY", "RECEIPT"] } as never));

  it("Settings: the company chooses the token printing mode", async () => {
    api.saveSettings.mockImplementation(async (body: unknown) => body);
    at("/laundry/settings", <LaundrySettingsPage />);
    const select = (await screen.findByLabelText("Token printing mode")) as HTMLSelectElement;
    expect(select.value).toBe("single");
    expect(Array.from(select.options).map((o) => o.value)).toEqual(["single", "category", "none"]);
    fireEvent.change(select, { target: { value: "category" } });
    await act(async () => { fireEvent.click(screen.getByText("Save")); });
    expect(api.saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ token_mode: "category" }));
  });

  it("Category-wise order: token column, Tokens print button and token range in the title", async () => {
    api.order.mockResolvedValue({ ...order, token_mode: "category", token_display: "005-006",
      tokens: [{ token_display: "005", label: "Shirt", pieces: 1 }, { token_display: "006", label: "Trouser", pieces: 1 }],
      pieces: [{ ...order.pieces[0], token: "005" }] });
    api.printPayload.mockResolvedValue({ tokens: [{ token: "005" }], tags: [], settings: {} });
    at("/laundry/orders/7", <LaundryOrderDetailPage />, "/laundry/orders/:id");
    expect(await screen.findByText(/Token 005-006 · LO-00007/)).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Token" })).toBeTruthy();
    expect(screen.getByText("005")).toBeTruthy();
    expect(screen.getByText("Tokens not printed")).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /^Tokens$/ })); });
    expect(api.printPayload).toHaveBeenCalledWith(7, "tags", undefined);
    expect(printLaundryTags).toHaveBeenCalled();
  });

  it("No-token order: no token text or print button, handover verified by receipt QR", async () => {
    api.order.mockResolvedValue({ ...order, token_mode: "none", token_no: null, token_display: null, tags_printed: true,
      tokens: [], pieces: [{ ...order.pieces[0], token: null }] });
    api.handover.mockResolvedValue({ order });
    at("/laundry/orders/7", <LaundryOrderDetailPage />, "/laundry/orders/:id");
    expect(await screen.findByText("LO00007-01")).toBeTruthy();
    expect(screen.queryByText(/Token/)).toBeNull();
    expect(screen.queryByRole("button", { name: /^Tokens$|^Tags$/ })).toBeNull();
    expect(screen.queryByText(/not printed/)).toBeNull();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /HAND OVER 1 PIECES/ })); });
    expect(api.handover).toHaveBeenCalledWith(7, expect.objectContaining({ verification: "receipt_qr", garment_ids: [70] }));
  });

  it("Lists show no token for a no-token order", async () => {
    api.orders.mockResolvedValue({ total: 1, items: [{ ...order, token_mode: "none", token_no: null, token_display: null }] });
    at("/laundry/orders", <LaundryOrdersPage mode="orders" />);
    expect((await screen.findAllByText("LO-00007")).length).toBeGreaterThan(0);
    expect(screen.queryByText("null")).toBeNull();
  });
});
