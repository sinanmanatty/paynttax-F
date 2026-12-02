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
    const raw = buildInvoiceEscPos(payload);
    expect(raw).toContain("INVOICE");
    expect(raw).toContain("SRV-0457");
    expect(raw).not.toMatch(/[^\x00-\x7F]/); // printer-safe ASCII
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
