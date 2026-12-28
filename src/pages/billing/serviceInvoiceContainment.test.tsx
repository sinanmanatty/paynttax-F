// Service Invoice page (SI-0 containment + SI-2 server save).
//   * Save switched OFF (release flag off, the default): nothing is sent, nothing
//     is stored, Save / Save & Print are disabled and explained.
//   * Save switched ON: the SI-1 payload goes to POST /service-invoice, success is
//     shown only for a confirmed numbered invoice, repeated clicks and retries
//     cannot create a second invoice, failures never print, Reset clears the form,
//     and the legacy browser-stored invoices are never read, written or deleted.
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const toastError = vi.fn();
const toastSuccess = vi.fn();
const toastInfo = vi.fn();
vi.mock("react-hot-toast", () => ({
  default: Object.assign((...a: unknown[]) => toastInfo(...a), {
    error: (...a: unknown[]) => toastError(...a),
    success: (...a: unknown[]) => toastSuccess(...a),
  }),
}));
const openPrintForm = vi.fn();
vi.mock("../../context/PrintModalContext", () => ({ usePrintModal: () => ({ openPrintForm }) }));
vi.mock("../../components/layout/Layout", () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock("../../components/common/Breadcrumb", () => ({ default: () => null }));
vi.mock("../../components/common/ModuleTabs", () => ({ default: () => null }));

let header: { onPrintClick?: () => void; hiddenActions?: string[] } = {};
vi.mock("../../components/Billing/BillingHeaderCard", () => ({
  default: (props: { basicInfo?: React.ReactNode; onPrintClick?: () => void; hiddenActions?: string[] }) => {
    header = props;
    return <div>{props.basicInfo}</div>;
  },
}));
vi.mock("../../components/Billing/CustomerCreationDrawer", () => ({ default: () => null }));
vi.mock("../../components/Billing/CreateItemDrawer", () => ({ default: () => null }));
vi.mock("../../components/Billing/TaxModeToggle", () => ({ default: () => null }));
vi.mock("../../components/Billing/useCustomers", () => ({
  useCustomers: () => ({ customers: [], reloadCustomers: vi.fn() }),
  useCustomerLedgerBalance: () => ({ balance: { customerId: null, status: "idle" }, refresh: vi.fn() }),
}));
vi.mock("../../components/Billing/MoreSalesInfoDrawer", () => ({ default: () => null }));

vi.mock("../../components/Billing/CustomerSelect", () => ({
  default: (p: { onChange: (c: unknown) => void }) => (
    <button onClick={() => p.onChange({ id: 5, name: "Acme", trn: "29ABCDE", phone: "9999", email: "a@x.test" })}>pick customer</button>
  ),
}));

let items: Record<string, unknown>[] = [];
let tableProps: Record<string, unknown> = {};
vi.mock("../../components/Billing/ProductTable", () => ({
  default: (props: Record<string, unknown> & { onGetItems?: (fn: () => unknown[]) => void }) => {
    tableProps = props;
    props.onGetItems?.(() => items);
    return null;
  },
}));
type PaymentSectionProps = {
  onPaymentMethodChange: (method: string) => void;
  onBankIdChange: (id: number | null) => void;
  onPaymentsChange: (payments: { id: number; mode: string; amount: number; bank_id?: number | null }[]) => void;
};
let paymentProps = {} as PaymentSectionProps;
vi.mock("../../components/Billing/PaymentSection", () => ({
  default: (props: PaymentSectionProps) => { paymentProps = props; return null; },
}));
let grandTotalToReport = 118;
let summaryProps: Record<string, unknown> & {
  onDiscountChange?: (discountPct: number, discountAmount: number) => void;
  onGrandTotalChange?: (val: number) => void;
  discountAmount?: number;
} = {};
vi.mock("../../components/Billing/SummaryCard", async () => {
  const React = await import("react");
  const MockSummaryCard = (props: Record<string, unknown> & { onGrandTotalChange?: (val: number) => void }) => {
    summaryProps = props;
    React.useEffect(() => {
      props.onGrandTotalChange?.(grandTotalToReport);
    }, [props]);
    return null;
  };
  return { default: MockSummaryCard };
});
vi.mock("../../utils/printCompanyProfile", () => ({
  createBasePrintSnapshot: vi.fn(),
  getTenantCurrency: vi.fn(() => Promise.resolve("INR")),
  usePrintCompanyProfile: () => ({ country: "India" }),
}));
vi.mock("../../utils/printBankDetails", () => ({ usePrintableBanks: () => [] }));

const createServiceInvoice = vi.fn();
const getNextServiceInvoiceNo = vi.fn();
const getServiceInvoiceById = vi.fn();
vi.mock("../../services/billing/serviceInvoiceService", () => ({
  createServiceInvoice: (...a: unknown[]) => createServiceInvoice(...a),
  getNextServiceInvoiceNo: (...a: unknown[]) => getNextServiceInvoiceNo(...a),
  getServiceInvoiceById: (...a: unknown[]) => getServiceInvoiceById(...a),
}));
const buildSnapshot = vi.fn();
vi.mock("../../utils/savedServiceInvoicePrint", () => ({
  buildSavedServiceInvoicePrintSnapshot: (...a: unknown[]) => buildSnapshot(...a),
}));

import ServiceInvoicePage from "./ServiceInvoicePage";

const legacyRows = JSON.stringify([{ id: 1, invoice_no: "7", customer_name: "Other Tenant Customer", grand_total: 100, items: [] }]);

const savedInvoice = (extra: Record<string, unknown> = {}) => ({
  id: 41, invoice_no: "SRV-0001", status: "posted", document_kind: "service", grand_total: 118, ...extra,
});

let uuid = 0;
beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("paynttax.serviceInvoices", legacyRows);
  localStorage.setItem("paynttax.serviceInvoiceCounter", "7");
  [toastError, toastSuccess, toastInfo, openPrintForm, createServiceInvoice, getNextServiceInvoiceNo,
    getServiceInvoiceById, buildSnapshot].forEach((m) => m.mockReset());
  getNextServiceInvoiceNo.mockResolvedValue({ data: { data: { invoice_no: "SRV-0001" } } });
  buildSnapshot.mockImplementation(async (inv: { invoice_no: string }) => ({ invoiceNo: inv.invoice_no, from: "server" }));
  uuid = 0;
  vi.stubGlobal("crypto", { randomUUID: () => `key-${++uuid}` });
  items = [{ product_id: 11, product_name: "AC Repair", product_code: "S1", qty: 1, unit: "Nos", rate: 100, discount_pct: 0, tax_id: 7, tax_pct: 18, scope: "Visit" }];
  grandTotalToReport = 118;
  header = {};
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

const renderPage = async (enabled: boolean) => {
  vi.stubEnv("VITE_SERVICE_INVOICE_SAVE_ENABLED", enabled ? "true" : "");
  render(<MemoryRouter><ServiceInvoicePage /></MemoryRouter>);
  await act(async () => {});
};
const pickCustomer = () => fireEvent.click(screen.getByText("pick customer"));
// Save asks "Are you sure…?" first (2026-12-28); "Yes" sends it. A form refused locally opens no confirm.
const clickSave = async (name = "Save") => {
  await act(async () => { fireEvent.click(screen.getByRole("button", { name })); });
  const yes = screen.queryByRole("button", { name: "Yes" });
  if (yes) await act(async () => { fireEvent.click(yes); });
};
const legacyUntouched = () => {
  expect(localStorage.getItem("paynttax.serviceInvoices")).toBe(legacyRows);
  expect(localStorage.getItem("paynttax.serviceInvoiceCounter")).toBe("7");
};

describe("Save switched off (default): SI-0 containment", () => {
  it("Save and Save & Print are disabled and explained; nothing is requested", async () => {
    await renderPage(false);
    expect((screen.getByRole("button", { name: "Save" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Save & Print" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Reset" }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByRole("status").textContent).toContain("temporarily disabled");
    expect(screen.getByDisplayValue("SRV-0001")).toBeTruthy();
    expect(getNextServiceInvoiceNo).toHaveBeenCalledTimes(1);
    expect(createServiceInvoice).not.toHaveBeenCalled();
    legacyUntouched();
  });

  it("header Print has nothing to print and sends nothing", async () => {
    await renderPage(false);
    await act(async () => { header.onPrintClick?.(); });
    expect(toastError).toHaveBeenCalledTimes(1);
    expect(openPrintForm).not.toHaveBeenCalled();
    expect(createServiceInvoice).not.toHaveBeenCalled();
    legacyUntouched();
  });
});

describe("Save switched on: real server save", () => {
  it("shows the server number preview, then posts the SI-1 payload and reports success after confirmation", async () => {
    await renderPage(true);
    expect(screen.getByDisplayValue("SRV-0001")).toBeTruthy();                 // never from localStorage (counter is 7)
    pickCustomer();
    createServiceInvoice.mockResolvedValue({ data: { data: savedInvoice() } });
    await clickSave();

    expect(createServiceInvoice).toHaveBeenCalledTimes(1);
    const payload = createServiceInvoice.mock.calls[0][0];
    expect(payload).toMatchObject({
      idempotency_key: "key-1", customer_id: 5, customer_name: "Acme", trn_no: "29ABCDE", currency: "INR",
      tax_mode: "exclusive", payment_method: "CREDIT", payments: [], discount_amount: 0, adjustment_amount: 0,
      items: [{ product_id: 11, scope_of_service: "Visit", qty: 1, rate: 100, tax_id: 7, tax_pct: 18, discount_pct: 0 }],
    });
    expect(payload).not.toHaveProperty("grand_total");
    expect(toastSuccess).toHaveBeenCalledWith("Service invoice SRV-0001 saved");
    expect(openPrintForm).not.toHaveBeenCalled();                              // plain Save does not print
    legacyUntouched();
  });

  it("the invoice discount is sent and also reduces the taxable amount in the grid", async () => {
    await renderPage(true);
    pickCustomer();
    act(() => { summaryProps.onDiscountChange?.(0, 30); });
    expect(tableProps.headerDiscount).toBe(30);                                // ProductTable applies it before tax
    createServiceInvoice.mockResolvedValue({ data: { data: savedInvoice() } });
    await clickSave();
    expect(createServiceInvoice.mock.calls[0][0].discount_amount).toBe(30);
  });

  it("single BANK keeps the selected bank; the visible bank is what is sent", async () => {
    await renderPage(true);
    pickCustomer();
    act(() => { paymentProps.onPaymentMethodChange("BANK"); paymentProps.onBankIdChange(7); });
    createServiceInvoice.mockResolvedValue({ data: { data: savedInvoice() } });
    await clickSave();
    expect(createServiceInvoice.mock.calls[0][0]).toMatchObject({ payment_method: "BANK", bank_id: 7 });
  });

  it("multiple payments are sent as MULTIPLE with each bank", async () => {
    await renderPage(true);
    pickCustomer();
    act(() => {
      paymentProps.onPaymentsChange([
        { id: 1, mode: "CASH", amount: 18 },
        { id: 2, mode: "BANK", amount: 100, bank_id: 8 },
      ]);
    });
    createServiceInvoice.mockResolvedValue({ data: { data: savedInvoice() } });
    await clickSave();
    expect(createServiceInvoice.mock.calls[0][0]).toMatchObject({
      payment_method: "MULTIPLE",
      payments: [{ mode: "CASH", amount: 18, bank_id: null }, { mode: "BANK", amount: 100, bank_id: 8 }],
    });
  });

  it("refuses locally (no request) without a customer, without services, or with mismatched splits", async () => {
    await renderPage(true);
    await clickSave();                                                         // no customer
    expect(toastError).toHaveBeenLastCalledWith("Please select a Customer");
    pickCustomer();
    items = [];
    await clickSave();
    expect(toastError).toHaveBeenLastCalledWith("Please add at least one service");
    items = [{ product_id: 11, qty: 1, rate: 100 }];
    act(() => { paymentProps.onPaymentsChange([{ id: 1, mode: "CASH", amount: 10 }, { id: 2, mode: "CREDIT", amount: 10 }]); });
    await clickSave();
    expect(toastError.mock.calls.at(-1)?.[0]).toMatch(/must equal Grand Total/);
    expect(createServiceInvoice).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Yes" })).toBeNull();   // nothing to confirm
  });

  it("Save asks first; Cancel sends nothing, Yes saves", async () => {
    await renderPage(true);
    pickCustomer();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Save" })); });
    expect(screen.getByText(/Are you sure you want to save Service Invoice/)).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Cancel" })); });
    expect(createServiceInvoice).not.toHaveBeenCalled();
    await clickSave();
    expect(createServiceInvoice).toHaveBeenCalledTimes(1);
  });

  it("repeated clicks while a save is running send ONE request", async () => {
    await renderPage(true);
    pickCustomer();
    let finish!: (v: unknown) => void;
    createServiceInvoice.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    // Several clicks land before React re-renders the button as disabled
    // ("Saving..."), so the in-flight guard itself must hold them back.
    const save = screen.getByRole("button", { name: "Save" });
    const saveAndPrint = screen.getByRole("button", { name: "Save & Print" });
    await act(async () => { fireEvent.click(save); });
    const yes = screen.getByRole("button", { name: "Yes" });
    await act(async () => { fireEvent.click(yes); fireEvent.click(yes); fireEvent.click(save); fireEvent.click(saveAndPrint); });
    expect(screen.queryByRole("button", { name: "Yes" })).toBeNull();   // in flight: no second confirm opens
    expect(createServiceInvoice).toHaveBeenCalledTimes(1);
    await act(async () => { finish({ data: { data: savedInvoice() } }); });
    expect(toastSuccess).toHaveBeenCalledTimes(1);
  });

  it("a backend validation error is shown clearly; nothing is printed or reported saved; retry reuses the same key", async () => {
    await renderPage(true);
    pickCustomer();
    createServiceInvoice.mockRejectedValueOnce({
      response: { status: 400, data: { detail: "SERVICE_INVOICE_ITEM_NOT_SERVICE: line 1 (Part) is a stock-tracked item." } },
    });
    await clickSave("Save & Print");
    expect(toastError).toHaveBeenLastCalledWith("line 1 (Part) is a stock-tracked item.", expect.anything());
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(openPrintForm).not.toHaveBeenCalled();                              // failed save never produces a tax invoice
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();         // form kept (customer + items still there)

    createServiceInvoice.mockResolvedValueOnce({ data: { data: savedInvoice() } });
    await clickSave();
    expect(createServiceInvoice.mock.calls[1][0].idempotency_key).toBe(createServiceInvoice.mock.calls[0][0].idempotency_key);
    expect(toastSuccess).toHaveBeenCalledTimes(1);
  });

  it("an edited form after a failure is a different invoice and gets a new key", async () => {
    await renderPage(true);
    pickCustomer();
    createServiceInvoice.mockRejectedValueOnce({ response: { status: 400, data: { detail: "nope" } } });
    await clickSave();
    items = [{ ...items[0], qty: 2 }];
    createServiceInvoice.mockResolvedValueOnce({ data: { data: savedInvoice() } });
    await clickSave();
    expect(createServiceInvoice.mock.calls[1][0].idempotency_key).not.toBe(createServiceInvoice.mock.calls[0][0].idempotency_key);
  });

  it("no response from the server: not reported saved, not printed, retry keeps the key", async () => {
    await renderPage(true);
    pickCustomer();
    createServiceInvoice.mockRejectedValueOnce(new Error("Network Error"));
    await clickSave("Save & Print");
    expect(toastError.mock.calls.at(-1)?.[0]).toMatch(/will not create a duplicate/);
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(openPrintForm).not.toHaveBeenCalled();
    createServiceInvoice.mockResolvedValueOnce({ data: { data: savedInvoice() } });
    await clickSave();
    expect(createServiceInvoice.mock.calls[1][0].idempotency_key).toBe(createServiceInvoice.mock.calls[0][0].idempotency_key);
  });

  it("a response that does not confirm a posted, numbered invoice is not success", async () => {
    await renderPage(true);
    pickCustomer();
    createServiceInvoice.mockResolvedValue({ data: { data: savedInvoice({ invoice_no: null }) } });
    await clickSave("Save & Print");
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(openPrintForm).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalled();
  });

  it("Save & Print prints the SAVED server invoice (not the form), then resets", async () => {
    await renderPage(true);
    pickCustomer();
    const server = savedInvoice({ grand_total: 118 });
    createServiceInvoice.mockResolvedValue({ data: { data: server } });
    await clickSave("Save & Print");
    expect(buildSnapshot).toHaveBeenCalledWith(server, []);
    expect(openPrintForm).toHaveBeenCalledWith("service_invoice", { invoiceNo: "SRV-0001", from: "server" });
    expect(screen.queryByDisplayValue("Acme")).toBeNull();
  });

  it("a print failure after a confirmed save does not undo or hide the save", async () => {
    await renderPage(true);
    pickCustomer();
    createServiceInvoice.mockResolvedValue({ data: { data: savedInvoice() } });
    openPrintForm.mockImplementation(() => { throw new Error("printer"); });
    await clickSave("Save & Print");
    expect(toastSuccess).toHaveBeenCalledWith("Service invoice SRV-0001 saved");
    expect(toastError.mock.calls.at(-1)?.[0]).toMatch(/SRV-0001 is saved, but printing failed/);
  });

  it("warns when the server total differs from the screen total (server is authoritative)", async () => {
    await renderPage(true);
    pickCustomer();
    createServiceInvoice.mockResolvedValue({ data: { data: savedInvoice({ grand_total: 117.5 }) } });
    await clickSave();
    expect(toastInfo.mock.calls.at(-1)?.[0]).toMatch(/Saved total 117.50 differs/);
  });

  it("header Print reprints the invoice just saved, re-read from the server; nothing to print before a save", async () => {
    await renderPage(true);
    await act(async () => { header.onPrintClick?.(); });
    expect(toastError).toHaveBeenCalledTimes(1);
    expect(openPrintForm).not.toHaveBeenCalled();

    pickCustomer();
    createServiceInvoice.mockResolvedValue({ data: { data: savedInvoice() } });
    await clickSave();
    getServiceInvoiceById.mockResolvedValue({ data: { data: savedInvoice({ payment_status: "unpaid" }) } });
    await act(async () => { header.onPrintClick?.(); });
    await waitFor(() => expect(openPrintForm).toHaveBeenCalledTimes(1));
    expect(getServiceInvoiceById).toHaveBeenCalledWith(41);
  });

  it("unsupported header actions are hidden instead of faking behaviour; More Info is connected", async () => {
    await renderPage(true);
    expect(header.hiddenActions).toEqual(expect.arrayContaining(["create_invoice_from", "settings"]));
    expect(header.hiddenActions).not.toContain("more_info");
  });

  it("Reset clears the form and drops the old attempt key", async () => {
    await renderPage(true);
    pickCustomer();
    createServiceInvoice.mockRejectedValueOnce(new Error("Network Error"));
    await clickSave();
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(summaryProps.discountAmount).toBe(0);
    pickCustomer();
    act(() => { summaryProps.onGrandTotalChange?.(118); });        // the remounted grid re-reports its totals
    createServiceInvoice.mockResolvedValueOnce({ data: { data: savedInvoice() } });
    await clickSave();
    expect(createServiceInvoice.mock.calls[1][0].idempotency_key).not.toBe(createServiceInvoice.mock.calls[0][0].idempotency_key);
    legacyUntouched();
  });
});
