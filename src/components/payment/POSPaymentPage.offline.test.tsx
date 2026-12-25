// A POS sale saved when the server cannot be reached (2026-12-25): the bill is queued with the lines the screen
// shows, by cash only, and a sale refused offline (credit) leaves nothing behind for the next attempt.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("../../context/PrintModalContext", () => ({ usePrintModal: () => ({ openPrintForm: vi.fn() }) }));
vi.mock("../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: { printMode: "thermal", askPrinterType: false }, saveStatus: "idle" }),
}));
vi.mock("../../utils/printCompanyProfile", () => ({
  fetchCompanyProfile: () => Promise.resolve({ companyName: "Shop", currencySymbol: "Rs", country: "India" }),
  createBasePrintSnapshot: async (b: Record<string, unknown>) => b,
  getTenantCurrency: () => Promise.resolve("INR"),
}));

const createInvoice = vi.fn();
vi.mock("../../services/billing/invoiceService", () => ({
  createInvoice: (payload: any, config?: any) => createInvoice(payload, config),
}));
const getProductById = vi.fn();
vi.mock("../../services/creations/productService", () => ({ getProductById: (id: number) => getProductById(id) }));
vi.mock("../../services/creations/bankService", () => ({
  getBanks: () => Promise.resolve({ data: { data: [] } }),
  updateBank: vi.fn(),
}));
let ledgerModes: string[] = [];
vi.mock("../../services/creations/ledgerService", () => ({ getPaymentModeLedgers: () => Promise.resolve(ledgerModes) }));

const queueOfflineBill = vi.fn();
let browserOffline = false;
vi.mock("../../offline/offlineBilling", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../offline/offlineBilling")>();
  return {
    ...actual,
    isBrowserOffline: () => browserOffline,
    getTenantId: () => "tenant-2",
    getTerminalId: () => "POS1",
    queueOfflineBill: (...args: unknown[]) => queueOfflineBill(...args),
  };
});
vi.mock("../../offline/offlineDb", () => ({ getOfflineDb: () => ({}) }));
let reachable = true;
let serverAnswers = true;
vi.mock("../../offline/serverReach", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../offline/serverReach")>()),
  serverReachable: () => reachable,
  checkServer: () => Promise.resolve(serverAnswers),
}));
const printHtmlDocument = vi.fn();
vi.mock("../../utils/printHtml", () => ({ printHtmlDocument: (...args: unknown[]) => printHtmlDocument(...args) }));

import POSPaymentPage from "./POSPaymentPage";

const networkError = () => Object.assign(new Error("Network Error"), { code: "ERR_NETWORK", request: {} });

// Biscuit: 5 pieces at 10, an offer (20%) on 2 of them, as the offer preview split the row.
const offer = { campaign_id: 5, campaign_name: "TEST Xmas 20", promotion_type: "PRICE_DISCOUNT" };
const cart = [{ id: 1, product_id: 1, name: "Biscuit", qty: 5, price: 10, rate: 10, tax_pct: 0, discount_pct: 0 }];
const pricingCart = [{ ...cart[0], discount_pct: 8, offer_segments: [
  { qty: 2, rate: 10, discount_pct: 20, is_free: false, campaigns: [offer] },
  { qty: 3, rate: 10, discount_pct: 0, is_free: false, campaigns: [] },
] }];

beforeEach(() => {
  reachable = true;
  serverAnswers = true;
  ledgerModes = [];
  browserOffline = false;
  getProductById.mockResolvedValue({ data: { data: { id: 1 } } });
  queueOfflineBill.mockResolvedValue({ invoiceNo: "POS1-0007" });
});
afterEach(() => {
  cleanup();
  createInvoice.mockReset();
  getProductById.mockReset();
  queueOfflineBill.mockReset();
  printHtmlDocument.mockReset();
  localStorage.clear();
});

const renderPage = (onSaved = vi.fn()) => {
  render(<POSPaymentPage total={46} cart={cart} pricingCart={pricingCart} customerName="Cash Sale"
    onBack={() => {}} onSaved={onSaved} />);
  return onSaved;
};
const save = () => fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));
const queued = (call = 0) => queueOfflineBill.mock.calls[call][1] as { clientMutationId: string; payload: any };

describe("POS payment without the server", () => {
  it("queues the bill with the offer's parts when the server is lost", async () => {
    reachable = false;
    const onSaved = renderPage();
    save();
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(createInvoice).not.toHaveBeenCalled();
    expect(getProductById).not.toHaveBeenCalled();
    const { payload } = queued();
    expect(payload.payment_method).toMatch(/^cash$/i);
    expect(payload.items.map((line: any) => [line.qty, line.rate, line.discount_pct])).toEqual([[2, 10, 20], [3, 10, 0]]);
    expect(payload.items[0].promotion_snapshot).toEqual({ promotions: [offer] });
    expect(payload.items[1].promotion_snapshot).toBeUndefined();
  });

  it("refuses credit offline without keeping it, then bills the same sale by cash", async () => {
    reachable = false;
    const onSaved = renderPage();
    fireEvent.click(screen.getByRole("button", { name: "CREDIT" }));
    save();
    expect(await screen.findByText("You are offline. Credit sales need a connection. Use cash, UPI, card or bank.")).toBeTruthy();
    expect(queueOfflineBill).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "CASH" }));
    save();
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(queueOfflineBill).toHaveBeenCalledTimes(1);
    expect(queued().payload.payment_method).toMatch(/^cash$/i);
  });

  it("bills a UPI sale offline", async () => {
    reachable = false;
    ledgerModes = ["UPI"];
    const onSaved = renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "UPI" }));
    save();
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(queued().payload.payment_method).toBe("UPI");
    expect(queued().payload.payments).toEqual([expect.objectContaining({ mode: "UPI", amount: 46 })]);
  });

  it("bills offline under the same key when the save gets no answer", async () => {
    createInvoice.mockRejectedValueOnce(networkError());
    const onSaved = renderPage();
    save();
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(createInvoice).toHaveBeenCalledTimes(1);
    const [sent, config] = createInvoice.mock.calls[0];
    expect(config).toEqual({ timeout: 30_000 });
    expect(queued().clientMutationId).toBe(sent.idempotency_key);
    expect(queued().payload.items).toHaveLength(2);
  });

  it("bills offline when the item check gets no answer", async () => {
    getProductById.mockRejectedValue(networkError());
    const onSaved = renderPage();
    save();
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(createInvoice).not.toHaveBeenCalled();
    expect(queueOfflineBill).toHaveBeenCalledTimes(1);
  });

  it("still says a removed item is gone when the server answers so", async () => {
    getProductById.mockRejectedValue(Object.assign(new Error("Not found"), { response: { status: 404, data: {} } }));
    renderPage();
    save();
    expect(await screen.findByText(/no longer exists/i)).toBeTruthy();
    expect(queueOfflineBill).not.toHaveBeenCalled();
  });

  it("saves as usual when the computer has no network but the server on it answers", async () => {
    browserOffline = true;
    createInvoice.mockResolvedValueOnce({ data: { data: {
      id: 9, invoice_no: "POS-0009", invoice_date: "2026-12-25", payment_method: "CASH", sub_total: 46,
      tax_amount: 0, discount_amount: 0, grand_total: 46, status: "posted", items: [],
    } } });
    const onSaved = renderPage();
    save();
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(createInvoice).toHaveBeenCalledTimes(1);
    expect(queueOfflineBill).not.toHaveBeenCalled();
  });

  it("bills offline when the computer has no network and the server does not answer", async () => {
    browserOffline = true;
    serverAnswers = false;
    const onSaved = renderPage();
    save();
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(createInvoice).not.toHaveBeenCalled();
    expect(getProductById).not.toHaveBeenCalled();
    expect(queueOfflineBill).toHaveBeenCalledTimes(1);
  });

  it("prints what was collected as the receipt's total", async () => {
    reachable = false;
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Save & Print/i }));
    await waitFor(() => expect(printHtmlDocument).toHaveBeenCalledTimes(1));
    const html = String(printHtmlDocument.mock.calls[0][0]);
    expect(html).toContain("POS1-0007");
    expect(html).toContain("46.00");
  });
});
