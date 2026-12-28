// Service Invoice page: More Info + customer credit information.
//   * More Info is in the header, opens/closes the shared drawer, and the chosen
//     Employee is sent to POST /service-invoice (and cleared by Reset).
//   * The payment area shows the SAME backend closing balance the Sales Invoice
//     shows (GET /customer/{id}.current_ledger_balance): per selected customer,
//     only in CREDIT, never stale after switching / clearing / Reset.
// Real: ServiceInvoicePage, PaymentSection, Multiple Payment modal, shared
// More Info drawer, useCustomerLedgerBalance. Mocked: network + layout shells.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-hot-toast", () => ({
  default: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));
vi.mock("../../context/PrintModalContext", () => ({ usePrintModal: () => ({ openPrintForm: vi.fn() }) }));
vi.mock("../../components/layout/Layout", () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock("../../components/common/Breadcrumb", () => ({ default: () => null }));
vi.mock("../../components/common/ModuleTabs", () => ({ default: () => null }));

let headerProps: { hiddenActions?: string[]; onAction?: (a: string) => void } = {};
vi.mock("../../components/Billing/BillingHeaderCard", () => ({
  default: (props: { basicInfo?: React.ReactNode; hiddenActions?: string[]; onAction?: (a: string) => void }) => {
    headerProps = props;
    return (
      <div>
        {props.basicInfo}
        {!(props.hiddenActions || []).includes("more_info") && (
          <button onClick={() => props.onAction?.("more_info")}>More Info</button>
        )}
      </div>
    );
  },
}));
vi.mock("../../components/Billing/CustomerCreationDrawer", () => ({ default: () => null }));
vi.mock("../../components/Billing/CreateItemDrawer", () => ({ default: () => null }));
vi.mock("../../components/Billing/TaxModeToggle", () => ({ default: () => null }));
vi.mock("../../components/Billing/CustomerSelect", () => ({
  default: (p: { onChange: (c: unknown) => void; onClear: () => void }) => (
    <div>
      <button onClick={() => p.onChange({ id: 5, name: "Acme", trn: "29ABCDE", phone: "9999", email: "a@x.test" })}>pick A</button>
      <button onClick={() => p.onChange({ id: 6, name: "Beta", trn: "", phone: "", email: "" })}>pick B</button>
      <button onClick={() => p.onClear()}>clear customer</button>
    </div>
  ),
}));
let items: Record<string, unknown>[] = [];
vi.mock("../../components/Billing/ProductTable", () => ({
  default: (props: { onGetItems?: (fn: () => unknown[]) => void }) => {
    props.onGetItems?.(() => items);
    return null;
  },
}));
vi.mock("../../components/Billing/SummaryCard", async () => {
  const React = await import("react");
  const MockSummaryCard = (props: { onGrandTotalChange?: (v: number) => void }) => {
    React.useEffect(() => { props.onGrandTotalChange?.(118); }, [props]);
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
vi.mock("../../utils/savedServiceInvoicePrint", () => ({ buildSavedServiceInvoicePrintSnapshot: vi.fn() }));

const {
  getCustomerById, getAllCustomers, getEmployeeSelection, saveEmployeeSelection, getEmployeeById,
  getStockLocations, getBanks, getPaymentModeLedgers,
} = vi.hoisted(() => ({
  getCustomerById: vi.fn(), getAllCustomers: vi.fn(),
  getEmployeeSelection: vi.fn(), saveEmployeeSelection: vi.fn(), getEmployeeById: vi.fn(),
  getStockLocations: vi.fn(), getBanks: vi.fn(), getPaymentModeLedgers: vi.fn(),
}));
vi.mock("../../services/creations/customerService", () => ({ getCustomerById, getAllCustomers }));
// The shared More Info drawer offers the employees assigned to the signed-in user (GET / PUT /employee/selection).
vi.mock("../../services/creations/employeeService", () => ({ getEmployeeSelection, saveEmployeeSelection, getEmployeeById }));
vi.mock("../../services/creations/stockLocationService", () => ({ getStockLocations }));
vi.mock("../../services/creations/bankService", () => ({ getBanks, updateBank: vi.fn() }));
vi.mock("../../services/creations/ledgerService", () => ({ getPaymentModeLedgers }));

const createServiceInvoice = vi.fn();
vi.mock("../../services/billing/serviceInvoiceService", () => ({
  createServiceInvoice: (...a: unknown[]) => createServiceInvoice(...a),
  getNextServiceInvoiceNo: () => Promise.resolve({ data: { data: { invoice_no: "SRV-0001" } } }),
  getServiceInvoiceById: vi.fn(),
}));

import ServiceInvoicePage from "./ServiceInvoicePage";

const BALANCES: Record<number, number> = { 5: 250, 6: -40 };     // Dr 250 / Cr 40
const A_TEXT = "CLOSING BALANCE: INR 250.00 Dr";
const B_TEXT = "CLOSING BALANCE: INR 40.00 Cr";
const balanceText = () => screen.queryByText(/CLOSING BALANCE/)?.textContent ?? null;
// GET /employee/selection: the employees assigned to this user and the remembered choice (null: none remembered yet,
// so with two assigned employees nothing is pre-selected and the user picks one).
const ASSIGNED = [{ id: 3, name: "Asha" }, { id: 4, name: "Ravi" }];
const employeeSelection = (employee_id: number | null) =>
  ({ data: { success: true, data: { employee_id, employees: ASSIGNED } } });

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  localStorage.clear();
  vi.clearAllMocks();
  headerProps = {};
  items = [{ product_id: 11, product_name: "AC Repair", qty: 1, unit: "Nos", rate: 100, discount_pct: 0, tax_id: 7, tax_pct: 18 }];
  getAllCustomers.mockResolvedValue({ data: { data: [] } });
  getCustomerById.mockImplementation((id: number) =>
    Promise.resolve({ data: { id, current_ledger_balance: BALANCES[id] } }));
  getEmployeeSelection.mockResolvedValue(employeeSelection(null));
  saveEmployeeSelection.mockImplementation((employee_id: number) =>
    Promise.resolve({ data: { success: true, data: { employee_id } } }));
  getEmployeeById.mockImplementation((id: number) =>
    Promise.resolve({ data: { success: true, data: ASSIGNED.find((e) => e.id === id) } }));
  getStockLocations.mockResolvedValue({ data: { data: [] } });
  getBanks.mockResolvedValue({ data: { data: [{ id: 1, name: "Bank A", is_primary: true, payment_eligible: true }] } });
  getPaymentModeLedgers.mockResolvedValue(["BANK"]);
  createServiceInvoice.mockResolvedValue({ data: { data: { id: 41, invoice_no: "SRV-0001", status: "posted", grand_total: 118 } } });
  vi.stubGlobal("crypto", { randomUUID: () => "key-1" });
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

const renderPage = async () => {
  vi.stubEnv("VITE_SERVICE_INVOICE_SAVE_ENABLED", "true");
  render(<MemoryRouter><ServiceInvoicePage /></MemoryRouter>);
  await act(async () => {});
  await screen.findByRole("button", { name: "CREDIT" });          // PaymentSection loaded (default mode CREDIT)
};
const click = async (name: string | RegExp) => { await act(async () => { fireEvent.click(screen.getByRole("button", { name })); }); };
const pickMode = async (current: string, next: string) => {
  await click(current);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: next })); });
};
const drawer = () => screen.getByRole("dialog", { hidden: true });
const closedDrawer = () => screen.queryByRole("dialog", { hidden: true });       // a closed drawer is unmounted
// More Info > Employee: the list comes from GET /employee/selection; the shared Select opens on click and picks on
// mousedown; the choice is remembered (PUT /employee/selection) and then put on the form.
const chooseEmployee = async (name: string, id: number) => {
  await waitFor(() => expect(getEmployeeSelection).toHaveBeenCalled());
  const select = within(drawer()).getByText("Select employee").closest("button")!;
  await waitFor(() => expect(select.disabled).toBe(false));          // enabled once the assigned employees are loaded
  fireEvent.click(select);
  fireEvent.mouseDown(await screen.findByRole("option", { name }));
  await waitFor(() => expect(saveEmployeeSelection).toHaveBeenCalledWith(id));
  await waitFor(() => expect(within(drawer()).queryByText(name)).not.toBeNull());
};

describe("More Info", () => {
  it("is visible in the header (not hidden, not a placeholder)", async () => {
    await renderPage();
    expect(headerProps.hiddenActions).not.toContain("more_info");
    expect(screen.getByRole("button", { name: "More Info" })).toBeTruthy();
  });

  it("opens and closes the shared drawer, with only the Service-applicable fields", async () => {
    getEmployeeSelection.mockResolvedValue(employeeSelection(3));     // remembered employee: DONE requires one
    await renderPage();
    expect(closedDrawer()).toBeNull();
    await click("More Info");
    expect(drawer().getAttribute("aria-hidden")).toBe("false");
    expect(within(drawer()).getByText("More Service Info")).toBeTruthy();
    for (const field of ["Credit Period (Days)", "Stock Location"]) {
      expect(within(drawer()).getByText(field)).toBeTruthy();
    }
    for (const gone of ["Series", "User ID", "Pricelist", "Sales Ledger"]) {
      expect(within(drawer()).queryByText(gone)).toBeNull();
    }
    await click("CANCEL");
    expect(closedDrawer()).toBeNull();
    await click("More Info");
    await click("DONE");
    expect(closedDrawer()).toBeNull();
  });

  it("the Employee chosen in More Info is saved through POST /service-invoice", async () => {
    await renderPage();
    fireEvent.click(screen.getByText("pick A"));
    await click("More Info");
    await chooseEmployee("Asha", 3);
    await click("DONE");
    await click("Save");
    await click("Yes");   // the save confirm
    expect(createServiceInvoice).toHaveBeenCalledTimes(1);
    const payload = createServiceInvoice.mock.calls[0][0];
    expect(payload.employee_id).toBe(3);
    expect(payload.credit_period).toBeUndefined();                 // blank Credit Period is not sent
    for (const key of ["stock_location_id", "sales_ledger", "pricelist"]) expect(payload).not.toHaveProperty(key);
  });

  it("a Credit Period typed in More Info is sent as whole days", async () => {
    await renderPage();
    fireEvent.click(screen.getByText("pick A"));
    await click("More Info");
    fireEvent.change(within(drawer()).getByPlaceholderText("Credit Period (Days)"), { target: { value: "30" } });
    await click("DONE");
    await click("Save");
    await click("Yes");   // the save confirm
    expect(createServiceInvoice.mock.calls[0][0].credit_period).toBe(30);
  });

  it("no Employee chosen: employee_id is omitted; Reset clears a chosen Employee", async () => {
    await renderPage();
    fireEvent.click(screen.getByText("pick A"));
    await click("Save");
    await click("Yes");   // the save confirm
    expect(createServiceInvoice.mock.calls[0][0].employee_id).toBeUndefined();   // not serialized (backend: 422)

    await click("More Info");
    await chooseEmployee("Asha", 3);
    await click("DONE");
    await click("More Info");
    await waitFor(() => expect(within(drawer()).queryByText("Asha")).not.toBeNull());   // kept after reopening
    await click("DONE");
    await click("Reset");
    await click("More Info");
    await waitFor(() => expect(within(drawer()).queryByText("Select employee")).not.toBeNull());
    expect(within(drawer()).queryByText("Asha")).toBeNull();
    await click("DONE");
    fireEvent.click(screen.getByText("pick A"));
    await click("Save");
    await click("Yes");   // the save confirm
    expect(createServiceInvoice.mock.calls[1][0].employee_id).toBeUndefined();
  });
});

describe("Attachments", () => {
  it("Service Invoice shows no Upload Files section (attachments are not stored)", async () => {
    await renderPage();
    expect(screen.queryByText("Attach File(s) to Invoice")).toBeNull();
    expect(screen.queryByRole("button", { name: /Upload Files/ })).toBeNull();
    expect(screen.queryByText(/You can upload multiple files/)).toBeNull();
  });

  it("other billing pages keep the Upload Files section", async () => {
    const { default: PaymentSection } = await import("../../components/Billing/PaymentSection");
    render(
      <PaymentSection type="billing" saleTotal={0} paymentMethod="CASH" onPaymentMethodChange={() => undefined}
        payments={[]} onPaymentsChange={() => undefined} narration="" onNarrationChange={() => undefined} />,
    );
    await screen.findByRole("button", { name: /Upload Files/ });
    expect(screen.getByText("Attach File(s) to Invoice")).toBeTruthy();
  });
});

describe("Customer credit information", () => {
  it("before a customer is chosen: 'Select customer' and no backend balance request", async () => {
    await renderPage();
    expect(screen.getByText("Select customer")).toBeTruthy();
    expect(getCustomerById).not.toHaveBeenCalled();
  });

  it("CREDIT shows the selected customer's backend closing balance", async () => {
    await renderPage();
    fireEvent.click(screen.getByText("pick A"));
    await screen.findByText(A_TEXT);
    expect(getCustomerById).toHaveBeenCalledWith(5);
  });

  it("switching customers replaces the figure and never shows the previous customer's amount", async () => {
    await renderPage();
    fireEvent.click(screen.getByText("pick A"));
    await screen.findByText(A_TEXT);
    fireEvent.click(screen.getByText("pick B"));
    expect(balanceText()).not.toBe(A_TEXT);                          // immediately: loading, not stale
    await screen.findByText(B_TEXT);
    expect(screen.queryByText(A_TEXT)).toBeNull();
  });

  it("clearing the customer and Reset clear the displayed balance", async () => {
    await renderPage();
    fireEvent.click(screen.getByText("pick A"));
    await screen.findByText(A_TEXT);
    fireEvent.click(screen.getByText("clear customer"));
    await screen.findByText("Select customer");

    fireEvent.click(screen.getByText("pick B"));
    await screen.findByText(B_TEXT);
    await click("Reset");
    await screen.findByText("Select customer");
    expect(balanceText()).toBeNull();
  });

  it("a balance that cannot be loaded says so instead of inventing a figure", async () => {
    getCustomerById.mockRejectedValueOnce(new Error("boom"));
    await renderPage();
    fireEvent.click(screen.getByText("pick A"));
    await screen.findByText("Balance unavailable");
  });

  it("CASH and BANK do not show the customer balance; CREDIT shows it again", async () => {
    await renderPage();
    fireEvent.click(screen.getByText("pick A"));
    await screen.findByText(A_TEXT);

    await pickMode("CREDIT", "CASH");
    expect(balanceText()).toBeNull();
    await pickMode("CASH", "BANK");
    expect(balanceText()).toBeNull();
    await pickMode("BANK", "CREDIT");
    await screen.findByText(A_TEXT);
  });

  it("Multiple Payment: partial CASH + unpaid CREDIT shows the balance on the CREDIT row and saves both splits", async () => {
    await renderPage();
    fireEvent.click(screen.getByText("pick A"));
    await screen.findByText(A_TEXT);

    await click(/Multiple Mode ON/);
    expect(balanceText()).toBeNull();                                // the single-mode status is gone
    await click("Add");

    const chooseMode = async (mode: string) => {
      await act(async () => { fireEvent.click(screen.getAllByRole("button", { name: "Payment Mode" })[0]); });
      await act(async () => { fireEvent.mouseDown(screen.getByRole("option", { name: mode })); });
    };
    const addSplit = async (amount: string) => {
      fireEvent.change(screen.getByPlaceholderText("Amount"), { target: { value: amount } });
      const adds = screen.getAllByRole("button", { name: "Add" });
      await act(async () => { fireEvent.click(adds[adds.length - 1]); });
    };

    await chooseMode("CASH");
    expect(balanceText()).toBeNull();                                // not shown on a CASH row
    await addSplit("18");
    await chooseMode("CREDIT");
    expect(balanceText()).toBe(A_TEXT);                              // shown on the CREDIT row, this customer's
    await addSplit("100");
    expect(screen.getByText(/Remaining: INR 0\.00/)).toBeTruthy();
    await click("Done");

    expect(screen.getByText(/CASH INR 18\.00/)).toBeTruthy();
    expect(screen.getByText(/CREDIT INR 100\.00/)).toBeTruthy();    // the unpaid (outstanding) part of this invoice

    await click("Save");
    await click("Yes");   // the save confirm
    const payload = createServiceInvoice.mock.calls[0][0];
    expect(payload.payment_method).toBe("MULTIPLE");
    expect(payload.payments.map((p: { mode: string; amount: number }) => [p.mode, p.amount])).toEqual([["CASH", 18], ["CREDIT", 100]]);
  });

  it("Multiple Payment cannot be Done while the split does not match the total", async () => {
    await renderPage();
    fireEvent.click(screen.getByText("pick A"));
    await click(/Multiple Mode ON/);
    await click("Add");
    await act(async () => { fireEvent.click(screen.getAllByRole("button", { name: "Payment Mode" })[0]); });
    await act(async () => { fireEvent.mouseDown(screen.getByRole("option", { name: "CASH" })); });
    fireEvent.change(screen.getByPlaceholderText("Amount"), { target: { value: "18" } });
    const adds = screen.getAllByRole("button", { name: "Add" });
    await act(async () => { fireEvent.click(adds[adds.length - 1]); });
    await click("Done");
    await screen.findByText("Payments must match sale total");
    expect(createServiceInvoice).not.toHaveBeenCalled();
  });
});
