// Laundry 2026-12-01: Billing page (fully ready orders, collect once, invoice), Pickup & Delivery
// actions, Offers master, Purchase screens and the customer invoice print builder.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-hot-toast", () => ({ default: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));
vi.mock("../../components/layout/Layout", () => ({ default: ({ children }: { children: unknown }) => <div>{children as never}</div> }));
vi.mock("../../components/common/Breadcrumb", () => ({ default: () => null }));
vi.mock("../../components/common/ModuleTabs", () => ({ default: () => null }));
vi.mock("../../utils/PrintService", () => ({ printRawEscPos: vi.fn(async () => true) }));

const api = vi.hoisted(() => ({
  bootstrap: vi.fn(), billingList: vi.fn(), billingView: vi.fn(), bill: vi.fn(), invoice: vi.fn(), printEvent: vi.fn(async () => null),
  orders: vi.fn(), staff: vi.fn(async () => [{ id: 7, name: "Rafeeq" }]), logistics: vi.fn(), offers: vi.fn(), services: vi.fn(),
  branches: vi.fn(async () => [{ id: 1, name: "MG Road" }]), saveOffer: vi.fn(), offerStatus: vi.fn(), removeOffer: vi.fn(),
  consumables: vi.fn(async () => []), suppliers: vi.fn(async () => []), purchaseTaxes: vi.fn(async () => []),
  purchaseReport: vi.fn(), purchases: vi.fn(), purchase: vi.fn(), savePurchase: vi.fn(), saveSupplier: vi.fn(),
  saveConsumable: vi.fn(), payPurchase: vi.fn(),
}));
vi.mock("../../services/laundry/laundryService", () => ({ laundryApi: api, newRequestKey: (p = "lo") => `${p}-key-1` }));

import LaundryBillingPage from "./LaundryBillingPage";
import LaundryDeliveryPage from "./LaundryDeliveryPage";
import LaundryOffersPage from "./LaundryOffersPage";
import LaundryPurchasePage from "./LaundryPurchasePage";
import { buildInvoiceEscPos, buildInvoiceHtml } from "../../utils/laundryPrint";
import { useAuthStore } from "../../store/authStore";

const boot = { settings: { billing_before_handover: true }, payment: { modes: [{ code: "CASH", label: "Cash", needs_bank: false }, { code: "UPI", label: "UPI / Online", needs_bank: true }], banks: [{ id: 3, name: "HDFC" }] } };
const row = { id: 11, order_no: "LO-00011", token_display: "007", token_date: "2026-12-01", customer_name: "Sajjad", customer_mobile: "+919876543210",
  pieces_total: 11, grand_total: 998, discount_amount: 0, paid: 500, balance: 498, payment_status: "PARTIAL", order_type: "walk_in" };
const view = {
  ...row, version: 4, billed: false, pieces_ready: 11, lines: [{ id: 1, description: "Shirt · Wash & Iron", qty: 5, amount: 200 }], addons: [],
  billing: { order_total: 998, discount: 0, offer_name: null, advance_paid: 500, previously_paid: 0, collected_at_billing: 0, amount_due: 498, reasons: [] },
};

const renderAt = (path: string, element: ReactElement, route = path) =>
  render(<MemoryRouter initialEntries={[path]}><Routes><Route path={route} element={element} /></Routes></MemoryRouter>);

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ permissions: ["LAUNDRY_DELIVERY", "RECEIPT", "LAUNDRY_MASTERS", "LAUNDRY_PURCHASE"] } as never);
  api.bootstrap.mockResolvedValue(boot);
  api.billingList.mockResolvedValue({ total: 1, items: [row] });
  api.billingView.mockResolvedValue(view);
});
afterEach(cleanup);

describe("Billing page", () => {
  it("lists ready orders and bills once after the ready check", async () => {
    api.bill.mockResolvedValue({ replay: false, order: { ...view, billed: true, payment_status: "PAID",
      billing: { ...view.billing, collected_at_billing: 498, amount_due: 0 } } });
    renderAt("/laundry/billing?order=11", <LaundryBillingPage />, "/laundry/billing");
    expect(await screen.findByText("LO-00011")).toBeTruthy();
    const button = await screen.findByRole("button", { name: /COLLECT 498.00 & GENERATE INVOICE/ });
    expect((button as HTMLButtonElement).disabled).toBe(true); // ready check not ticked yet
    fireEvent.click(screen.getByLabelText(/pieces are ready and checked/));
    expect((button as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(button);
    await waitFor(() => expect(api.bill).toHaveBeenCalledTimes(1));
    expect(api.bill.mock.calls[0][1]).toMatchObject({ idempotency_key: "bill-key-1", confirm_ready: true, allow_balance: false,
      payment: { method: "CASH", amount: 498 } });
    expect(await screen.findByRole("button", { name: /Print invoice/ })).toBeTruthy();
  });

  it("needs 'pays later' for a short payment and shows why an order is not billable", async () => {
    renderAt("/laundry/billing?order=11", <LaundryBillingPage />, "/laundry/billing");
    const amount = await screen.findByLabelText("Amount collected now", { selector: "input" }).catch(() => null)
      ?? (await screen.findAllByRole("textbox")).find((el) => (el as HTMLInputElement).value === "498");
    fireEvent.change(amount as HTMLElement, { target: { value: "100" } });
    fireEvent.click(screen.getByLabelText(/pieces are ready and checked/));
    const button = screen.getByRole("button", { name: /COLLECT 100.00/ });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByLabelText(/pays the remaining/));
    expect((button as HTMLButtonElement).disabled).toBe(false);
    cleanup();
    api.billingView.mockResolvedValue({ ...view, billing: { ...view.billing, reasons: ["2 piece(s) are still in process."] } });
    renderAt("/laundry/billing?order=11", <LaundryBillingPage />, "/laundry/billing");
    expect(await screen.findByText("2 piece(s) are still in process.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /GENERATE INVOICE/ })).toBeNull();
  });
});

describe("Invoice print", () => {
  const payload = {
    print: { company: { name: "Clean Fold", address: "MG Road", phone: "0484 222", tax_number: "32ABCDE1234F1Z5" }, thermal: { thermalReceiptWidth: "80mm" } },
    invoice: { invoice_no: "SRV-0457", invoice_date: "2026-12-01T17:30", order_no: "LO-00011", token: "007", token_date: "2026-12-01",
      customer_name: "Sajjad", customer_mobile: "+91 98xxxxx210", pieces_total: 11, tax_mode: "inclusive",
      lines: [{ description: "Shirt · Wash & Iron", qty: 5, unit: "Nos", rate: 40, amount: 200 }], taxes: [{ rate: 18, amount: 152.24 }],
      sub_total: 998, discount: 50, offer_name: "Onam", order_total: 948, advance_paid: 500, previously_paid: 0,
      collected_at_billing: 448, collected_now_method: "UPI", amount_due: 0, payment_methods: ["CASH", "UPI"], payment_status: "PAID" },
  };
  it("prints a full customer bill separate from the token", () => {
    const html = buildInvoiceHtml(payload);
    for (const text of ["Clean Fold", "SRV-0457", "LO-00011", "007", "Sajjad", "Discount (Onam)", "Tax 18% (incl)", "948.00", "Advance paid",
      "Paid now (UPI)", "448.00", "BALANCE", "PAID", "Paid by CASH, UPI"]) expect(html).toContain(text);
    expect(buildInvoiceHtml(payload, { reprint: true })).toContain("REPRINT");
    // UAT 2026-12-01: values sit in wrapping label/value rows (no nowrap table cell that pushes them off
    // the paper), and quantity, rate and amount stay apart.
    expect(html).toContain('<div class="iv"><span>Customer</span><span>Sajjad</span></div>');
    expect(html).toContain("<span>5 x 40.00</span><span>200.00</span>");
    expect(html).not.toContain('class="n"');
    const raw = buildInvoiceEscPos(payload);
    expect(raw).toContain("INVOICE");
    expect(raw).toContain("SRV-0457");
    expect(raw).not.toMatch(/[^\x00-\x7F]/); // printer-safe ASCII
  });
});

describe("Pickup & Delivery page", () => {
  it("offers bill-first for unbilled delivery orders and sends billed orders out", async () => {
    const base = { ...row, status: "READY", order_type: "pickup_delivery", logistics_status: "AT_STORE", delivery_stage: "READY_FOR_DELIVERY",
      version: 5, trip: { address: "12 Marine Drive", delivery_slot: "17-19", delivery_staff_id: 7 } };
    api.orders.mockResolvedValue({ items: [{ ...base, billed: false }, { ...base, id: 12, order_no: "LO-00012", billed: true }] });
    api.logistics.mockResolvedValue({});
    renderAt("/laundry/delivery", <LaundryDeliveryPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Pickups" }));
    expect(await screen.findByText("Bill first")).toBeTruthy();
    const buttons = screen.getAllByRole("button", { name: "Out for delivery" });
    fireEvent.click(buttons[buttons.length - 1]); // the row action (the first one is the tab)
    await waitFor(() => expect(api.logistics).toHaveBeenCalledWith(12, { action: "out_for_delivery", version: 5, staff_id: 7 }));
  });
});

describe("Offers and purchases", () => {
  it("creates an offer", async () => {
    api.offers.mockResolvedValue([]);
    api.services.mockResolvedValue([{ id: 2, name: "Wash & Iron", is_active: true }]);
    api.saveOffer.mockResolvedValue({});
    renderAt("/laundry/offers", <LaundryOffersPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Create offer" }));
    const inputs = screen.getAllByRole("textbox");
    fireEvent.change(inputs[0], { target: { value: "Onam 10%" } });
    fireEvent.change(inputs[1], { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: "Save offer" }));
    await waitFor(() => expect(api.saveOffer).toHaveBeenCalledTimes(1));
    expect(api.saveOffer.mock.calls[0][0]).toMatchObject({ name: "Onam 10%", offer_type: "percentage", discount_kind: "percent", discount_value: 10 });
  });

  it("shows the purchase dashboard totals", async () => {
    api.purchaseReport.mockResolvedValue({ totals: { purchases: 2, amount: 2900, paid: 400, outstanding: 2500 },
      suppliers: [{ supplier: "Clean Chem", purchases: 2, amount: 2900 }], items: [], outstanding: [], stock: [] });
    renderAt("/laundry/purchase", <LaundryPurchasePage />);
    expect(await screen.findByText("2,500.00")).toBeTruthy();
    expect(screen.getByText(/Clean Chem/)).toBeTruthy();
  });
});
