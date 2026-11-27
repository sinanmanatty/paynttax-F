// Laundry pages render with the existing ERP shell and drive the Laundry API (T-UX smoke, T-IDEM-06,
// T-ORD-05c, T-CAT-18). The shell (Layout) is replaced by a passthrough so only Laundry code runs.
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-hot-toast", () => ({ default: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));
vi.mock("../../components/layout/Layout", () => ({ default: ({ children }: { children: unknown }) => <div>{children as never}</div> }));
vi.mock("../../components/common/Breadcrumb", () => ({ default: () => null }));
vi.mock("../../components/common/ModuleTabs", () => ({ default: () => null }));
vi.mock("../../utils/laundryPrint", () => ({ printLaundryReceipt: vi.fn(async () => true), printLaundryTags: vi.fn(async () => true) }));
vi.mock("recharts", () => {
  const Pass = ({ children }: { children?: unknown }) => <div>{children as never}</div>;
  return { ResponsiveContainer: Pass, LineChart: Pass, Line: () => null, XAxis: () => null, YAxis: () => null, CartesianGrid: () => null, Tooltip: () => null };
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
}));
vi.mock("../../services/laundry/laundryService", () => ({ laundryApi: api, newRequestKey: (p = "lo") => `${p}-key-1` }));
vi.mock("../../api/api", () => ({ default: { get: vi.fn(async () => ({ data: { data: [] } })) } }));

import LaundryNewOrderPage from "./LaundryNewOrderPage";
import LaundryOrdersPage from "./LaundryOrdersPage";
import LaundryOrderDetailPage from "./LaundryOrderDetailPage";
import LaundryDashboard from "./LaundryDashboard";
import LaundryMastersPage from "./LaundryMastersPage";
import LaundrySettingsPage from "./LaundrySettingsPage";
import LaundryReportsPage from "./LaundryReportsPage";

const boot = {
  settings: { seeded: true, express_enabled: true, token_digits: 3 },
  branch_id: 1, company_country: "India", tokens_today: 4,
  garments: [{ id: 1, name: "Shirt", group_code: "men", default_service_id: 10, is_active: true }],
  services: [{ id: 10, name: "Wash & Iron", pricing_basis: "per_unit", is_active: true }],
  addons: [], prices: [{ service_id: 10, garment_type_id: 1, branch_id: null, rate: 40, is_active: true }],
  payment: { modes: [{ code: "CASH", label: "Cash", needs_bank: false }], banks: [] }, permissions: ["LAUNDRY_ORDER"],
};
const order = {
  id: 7, order_no: "LO-00007", token_display: "005", customer_name: "Sajjad", customer_mobile: "+919876543210",
  branch_name: "MG Road", status: "READY", is_cancelled: false, pieces_total: 1, pieces_ready: 1, pieces_delivered: 0,
  grand_total: 40, version: 2, tags_printed: false, received_at_local: "2026-11-27T11:00", promised_at_local: "2026-11-29T11:00",
  invoice: { invoice_no: "SRV-0001", paid: 0, balance: 40 },
  pieces: [{ id: 70, piece_seq: 1, tag_code: "LO00007-01", garment_label: "Shirt", status: "READY", conditions: [] }],
  lines: [{ id: 1, description: "Shirt · Wash & Iron", qty: 1, amount: 40 }], addons: [], events: [],
};

beforeEach(() => {
  sessionStorage.clear();
  api.bootstrap.mockResolvedValue(boot);
  api.preview.mockResolvedValue({ lines: [{ client_ref: "x", amount: 40, piece_count: 1, rate: 40 }], pieces_total: 1, sub_total: 40, tax_amount: 6.1, grand_total: 40, tax_mode: "inclusive" });
  api.confirm.mockResolvedValue({ order: { ...order, token_display: "005" }, print: {} });
  api.lookup.mockResolvedValue({ kind: "mobile", orders: [], customers: [] });
  api.orders.mockResolvedValue({ total: 1, items: [order] });
  api.order.mockResolvedValue(order);
  api.dashboard.mockResolvedValue({ orders_today: 3, pieces_in: 12, ready_for_pickup: 1, due_today: 2, late: 0, collections_today: 500,
    outstanding: 40, aging: { "0-7": 1 }, trend: [], top_services: [], recent: [order], due_list: [], tags_not_printed: 1 });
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
    fireEvent.change(screen.getByPlaceholderText("Mobile (F2)"), { target: { value: "9876543210" } });
    await waitFor(() => expect(api.preview).toHaveBeenCalled());
    const button = await screen.findByText("CONFIRM & SAVE (F9)");
    expect(screen.getByText("Customer name is required for a new customer.")).toBeTruthy();
    expect((button as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByPlaceholderText("Customer name"), { target: { value: "Sajjad" } });
    await waitFor(() => expect((screen.getByText("CONFIRM & SAVE (F9)") as HTMLButtonElement).disabled).toBe(false));
    await act(async () => {
      fireEvent.click(screen.getByText("CONFIRM & SAVE (F9)"));
      fireEvent.click(screen.getByText("CONFIRM & SAVE (F9)"));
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
