import React from "react";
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

vi.mock("../../components/Billing/BillingHeaderCard", () => ({
  default: (props: { basicInfo?: React.ReactNode; onPrintClick?: () => void }) => (
    <div>{props.basicInfo}</div>
  ),
}));
vi.mock("../../components/Billing/CustomerCreationDrawer", () => ({ default: () => null }));
vi.mock("../../components/Billing/CreateItemDrawer", () => ({ default: () => null }));
vi.mock("../../components/Billing/TaxModeToggle", () => ({ default: () => null }));
vi.mock("../../components/Billing/useCustomers", () => ({
  useCustomers: () => ({ customers: [], reloadCustomers: vi.fn() }),
  useCustomerLedgerBalance: () => ({ balance: { customerId: null, status: "idle" }, refresh: vi.fn() }),
}));

vi.mock("../../components/Billing/CustomerSelect", () => ({
  default: (p: { onChange: (c: unknown) => void }) => (
    <button onClick={() => p.onChange({ id: 5, name: "Acme", trn: "29ABCDE", phone: "9999", email: "a@x.test" })}>
      pick customer
    </button>
  ),
}));

let items: Record<string, unknown>[] = [];
vi.mock("../../components/Billing/ProductTable", () => ({
  default: (props: { onGetItems?: (fn: () => unknown[]) => void }) => {
    props.onGetItems?.(() => items);
    return null;
  },
}));

vi.mock("../../components/Billing/PaymentSection", () => ({
  default: () => null,
}));

let grandTotalToReport = 118;
vi.mock("../../components/Billing/SummaryCard", () => {
  const MockSummaryCard = ({ onGrandTotalChange }: { onGrandTotalChange?: (val: number) => void }) => {
    React.useEffect(() => {
      onGrandTotalChange?.(grandTotalToReport);
    }, [onGrandTotalChange]);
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

import ServiceInvoicePage, { NUMBER_LOADING, NUMBER_UNAVAILABLE } from "./ServiceInvoicePage";

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("user", JSON.stringify({ id: 1, company_id: 1 }));
  [toastError, toastSuccess, toastInfo, openPrintForm, createServiceInvoice, getNextServiceInvoiceNo, getServiceInvoiceById].forEach((m) => m.mockReset());
  items = [{ product_id: 11, product_name: "Service A", qty: 1, rate: 100, tax_id: 1, tax_pct: 18 }];
  grandTotalToReport = 118;
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

const renderPage = async (enabled = true) => {
  vi.stubEnv("VITE_SERVICE_INVOICE_SAVE_ENABLED", enabled ? "true" : "");
  render(
    <MemoryRouter>
      <ServiceInvoicePage />
    </MemoryRouter>,
  );
  await act(async () => {});
};

describe("Service Invoice Number Display", () => {
  it("1. Successful number preview: displays the next server number in Invoice No field", async () => {
    getNextServiceInvoiceNo.mockResolvedValueOnce({
      data: { data: { invoice_no: "SRV-0001", series_id: 1 } },
    });

    await renderPage(false);

    expect(getNextServiceInvoiceNo).toHaveBeenCalledTimes(1);
    expect(screen.getByDisplayValue("SRV-0001")).toBeTruthy();
  });

  it("2. API failure: gracefully displays fallback without breaking page", async () => {
    getNextServiceInvoiceNo.mockRejectedValueOnce(new Error("500 Internal Server Error"));

    await renderPage(false);

    expect(getNextServiceInvoiceNo).toHaveBeenCalledTimes(1);
    // Shows the fallback placeholder without crashing
    expect(screen.getByDisplayValue(NUMBER_UNAVAILABLE)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reset" })).toBeTruthy();
  });

  it("3. Tenant switching: delayed response from previous tenant is ignored", async () => {
    let resolveTenant1: (val: unknown) => void = () => {};
    const tenant1Promise = new Promise((resolve) => {
      resolveTenant1 = resolve;
    });

    // Tenant 1 request is slow / delayed
    localStorage.setItem("user", JSON.stringify({ id: 1 }));
    getNextServiceInvoiceNo.mockReturnValueOnce(tenant1Promise);

    await renderPage(true);

    // Initial state while fetching is the loading placeholder
    expect(screen.getByDisplayValue(NUMBER_LOADING)).toBeTruthy();

    // Now switch to Tenant 2 and trigger next number fetch
    localStorage.setItem("user", JSON.stringify({ id: 2 }));
    getNextServiceInvoiceNo.mockReturnValue(
      Promise.resolve({
        data: { data: { invoice_no: "SRV-0099" } },
      }),
    );

    // Starting a new invoice or resetting for tenant 2
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => {
      expect(screen.getByDisplayValue("SRV-0099")).toBeTruthy();
    });

    // Now Tenant 1's delayed response finally arrives
    await act(async () => {
      resolveTenant1({
        data: { data: { invoice_no: "SRV-0001" } },
      });
    });

    // Must still display Tenant 2's number, never overwritten by Tenant 1
    expect(screen.getByDisplayValue("SRV-0099")).toBeTruthy();
    expect(screen.queryByDisplayValue("SRV-0001")).toBeNull();
  });

  it("4. Successful save showing the confirmed number", async () => {
    getNextServiceInvoiceNo.mockResolvedValueOnce({
      data: { data: { invoice_no: "SRV-0001" } },
    });
    createServiceInvoice.mockResolvedValueOnce({
      data: {
        data: {
          id: 42,
          invoice_no: "SRV-0042",
          status: "posted",
          document_kind: "service",
          grand_total: 118,
        },
      },
    });

    await renderPage(true);
    expect(screen.getByDisplayValue("SRV-0001")).toBeTruthy();

    fireEvent.click(screen.getByText("pick customer"));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes" }));   // the save confirm

    await waitFor(() => {
      expect(createServiceInvoice).toHaveBeenCalledTimes(1);
    });

    // Header displays the authoritative invoice number returned by backend
    await waitFor(() => expect(screen.getByDisplayValue("SRV-0042")).toBeTruthy());
  });

  it("5. New invoice requesting the next number: Reset fetches next number again", async () => {
    getNextServiceInvoiceNo
      .mockResolvedValueOnce({
        data: { data: { invoice_no: "SRV-0001" } },
      })
      .mockResolvedValueOnce({
        data: { data: { invoice_no: "SRV-0002" } },
      });

    createServiceInvoice.mockResolvedValueOnce({
      data: {
        data: {
          id: 41,
          invoice_no: "SRV-0001",
          status: "posted",
          document_kind: "service",
          grand_total: 118,
        },
      },
    });

    await renderPage(true);
    expect(screen.getByDisplayValue("SRV-0001")).toBeTruthy();

    fireEvent.click(screen.getByText("pick customer"));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes" }));   // the save confirm

    await waitFor(() => {
      expect(screen.getByDisplayValue("SRV-0001")).toBeTruthy();
    });

    // User starts a new invoice by clicking Reset
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));

    await waitFor(() => {
      expect(getNextServiceInvoiceNo).toHaveBeenCalledTimes(2);
      expect(screen.getByDisplayValue("SRV-0002")).toBeTruthy();
    });
  });
});
