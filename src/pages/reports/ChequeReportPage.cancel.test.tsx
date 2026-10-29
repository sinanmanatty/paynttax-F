// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ChequeReportPage from "./ChequeReportPage";
import { useAuthStore } from "../../store/authStore";

const api = vi.hoisted(() => ({
  getChequeRegisterReport: vi.fn(),
  getPdcReport: vi.fn(),
  cancelReceipt: vi.fn(),
  cancelPayment: vi.fn(),
  cancelVoucher: vi.fn(),
  getTenantCurrency: vi.fn(),
}));

vi.mock("../../services/reports/reportsService", () => ({
  getChequeRegisterReport: (...args: any[]) => api.getChequeRegisterReport(...args),
  getPdcReport: (...args: any[]) => api.getPdcReport(...args),
  getReportErrorMessage: () => "Failed to load report",
}));

vi.mock("../../services/billing/ledgerService", () => ({
  cancelReceipt: (...args: any[]) => api.cancelReceipt(...args),
  cancelPayment: (...args: any[]) => api.cancelPayment(...args),
}));

vi.mock("../../services/accounting/voucherService", () => ({
  cancelVoucher: (...args: any[]) => api.cancelVoucher(...args),
}));

vi.mock("../../utils/printCompanyProfile", () => ({
  getTenantCurrency: () => api.getTenantCurrency(),
}));

vi.mock("../../context/PrintModalContext", () => ({
  usePrintModal: () => ({ openPrintForm: vi.fn() }),
}));

vi.mock("../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({
    settings: { askPrinterType: false },
    currentTemplate: "modern",
    defaultPrinterType: "regular",
    saveStatus: "idle",
  }),
}));

vi.mock("../../components/layout/Layout", () => ({
  default: ({ children }: any) => <div data-testid="layout">{children}</div>,
}));

vi.mock("../../components/common/Breadcrumb", () => ({
  default: () => null,
}));

vi.mock("react-hot-toast", () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe("ChequeReportPage - Cancellation workflow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getTenantCurrency.mockResolvedValue("INR");
    useAuthStore.setState({
      role: "admin",
      permissions: ["ACCOUNTS", "RECEIPT", "PAYMENT", "JOURNAL"],
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("renders active cheques with Cancel action button and triggers modal", async () => {
    const mockCheques = [
      {
        id: "receipt-101",
        chequeNo: "CHQ-001",
        chequeDate: "2026-11-20",
        partyName: "Customer A",
        bankName: "HDFC Bank",
        type: "Received",
        amount: 2500,
        status: "Pending",
        clearedDate: "-",
        isCancelled: false,
        isReconciled: false,
        dueIn: "22 days",
        voucherNo: "RCP-0101",
        sourceType: "Customer Receipt",
      },
      {
        id: "payment-202",
        chequeNo: "CHQ-002",
        chequeDate: "2026-11-25",
        partyName: "Supplier B",
        bankName: "SBI Bank",
        type: "Issued",
        amount: 5000,
        status: "Cancelled",
        clearedDate: "-",
        isCancelled: true,
        isReconciled: false,
        dueIn: "-",
        voucherNo: "PAY-0202",
        sourceType: "Supplier Payment",
      },
    ];

    api.getChequeRegisterReport.mockResolvedValue(mockCheques);
    api.cancelReceipt.mockResolvedValue({ success: true });

    render(
      <MemoryRouter>
        <ChequeReportPage kind="cheque-register" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText("CHQ-001").length).toBeGreaterThan(0);
      expect(screen.getAllByText("Customer A").length).toBeGreaterThan(0);
    });

    // Active row has cancel button, cancelled row does not
    const cancelButtons = screen.getAllByTitle("Cancel");
    expect(cancelButtons.length).toBeGreaterThan(0);

    // Click cancel on active row
    fireEvent.click(cancelButtons[0]);

    // Modal opens
    await waitFor(() => {
      expect(screen.getByText("Cancel Transaction")).toBeDefined();
      expect(screen.getByText("RCP-0101")).toBeDefined();
    });

    // Enter reason and submit
    const textarea = screen.getByPlaceholderText(/Please describe the reason for cancelling/i);
    fireEvent.change(textarea, { target: { value: "Customer stopped payment" } });

    const confirmBtn = screen.getByRole("button", { name: /Confirm Cancellation/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(api.cancelReceipt).toHaveBeenCalledWith(101, "Customer stopped payment");
    });
  });


  it("does not render Cancel button for ordinary users lacking ACCOUNTS permission", async () => {
    useAuthStore.setState({
      role: "user",
      permissions: ["RECEIPT", "PAYMENT"],
    });

    const mockCheques = [
      {
        id: "receipt-101",
        chequeNo: "CHQ-001",
        chequeDate: "2026-11-20",
        partyName: "Customer A",
        bankName: "HDFC Bank",
        type: "Received",
        amount: 2500,
        status: "Pending",
        clearedDate: "-",
        isCancelled: false,
        isReconciled: false,
        dueIn: "22 days",
        voucherNo: "RCP-0101",
        sourceType: "Customer Receipt",
      },
    ];

    api.getChequeRegisterReport.mockResolvedValue(mockCheques);

    render(
      <MemoryRouter>
        <ChequeReportPage kind="cheque-register" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText("CHQ-001").length).toBeGreaterThan(0);
    });

    // Ordinary user cannot cancel: no cancel buttons rendered
    const cancelButtons = screen.queryAllByTitle("Cancel");
    expect(cancelButtons.length).toBe(0);
  });

  it("blocks cancellation when user has ACCOUNTS but lacks specific document permission", async () => {
    useAuthStore.setState({
      role: "user",
      permissions: ["ACCOUNTS"], // has ACCOUNTS but lacks RECEIPT
    });

    const mockCheques = [
      {
        id: "receipt-101",
        chequeNo: "CHQ-001",
        chequeDate: "2026-11-20",
        partyName: "Customer A",
        bankName: "HDFC Bank",
        type: "Received",
        amount: 2500,
        status: "Pending",
        clearedDate: "-",
        isCancelled: false,
        isReconciled: false,
        dueIn: "22 days",
        voucherNo: "RCP-0101",
        sourceType: "Customer Receipt",
      },
    ];

    api.getChequeRegisterReport.mockResolvedValue(mockCheques);

    render(
      <MemoryRouter>
        <ChequeReportPage kind="cheque-register" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText("CHQ-001").length).toBeGreaterThan(0);
    });

    // canCancel is false because user lacks RECEIPT, PAYMENT, or JOURNAL
    const cancelButtons = screen.queryAllByTitle("Cancel");
    expect(cancelButtons.length).toBe(0);
  });
});
