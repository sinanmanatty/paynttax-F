// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ChequeReportPage from "./ChequeReportPage";
import { useAuthStore } from "../../store/authStore";

const api = vi.hoisted(() => ({
  getChequeRegisterReport: vi.fn(),
  getPdcReport: vi.fn(),
  clearIncomingCheque: vi.fn(),
  unclearIncomingCheque: vi.fn(),
  clearOutgoingCheque: vi.fn(),
  unclearOutgoingCheque: vi.fn(),
  getTenantCurrency: vi.fn(),
}));

vi.mock("../../services/reports/reportsService", () => ({
  getChequeRegisterReport: (...args: any[]) => api.getChequeRegisterReport(...args),
  getPdcReport: (...args: any[]) => api.getPdcReport(...args),
  getReportErrorMessage: () => "Failed to load report",
}));

vi.mock("../../services/accounting/chequeDepositService", () => ({
  clearIncomingCheque: (...args: any[]) => api.clearIncomingCheque(...args),
  unclearIncomingCheque: (...args: any[]) => api.unclearIncomingCheque(...args),
  clearOutgoingCheque: (...args: any[]) => api.clearOutgoingCheque(...args),
  unclearOutgoingCheque: (...args: any[]) => api.unclearOutgoingCheque(...args),
  createDepositSlip: vi.fn(),
  markPaymentPresented: vi.fn(),
  getDepositSlips: vi.fn().mockResolvedValue({ success: true, data: [] }),
  getDepositSlipById: vi.fn(),
  voidDepositSlip: vi.fn(),
  clearDepositSlipItems: vi.fn(),
}));

vi.mock("../../services/billing/ledgerService", () => ({
  cancelReceipt: vi.fn(),
  cancelPayment: vi.fn(),
}));

vi.mock("../../services/accounting/voucherService", () => ({
  cancelVoucher: vi.fn(),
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

describe("ChequeReportPage - Clearance workflow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getTenantCurrency.mockResolvedValue("INR");
    useAuthStore.setState({
      role: "admin",
      permissions: ["ACCOUNTS", "RECEIPT", "PAYMENT"],
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("renders Clear Cheque action for eligible cheque and submits clearance", async () => {
    const mockCheques = [
      {
        id: "receipt-101",
        rawId: 101,
        chequeNo: "CHQ-CLEAR-1",
        chequeDate: "2026-10-20",
        partyName: "Customer Alpha",
        bankName: "HDFC Bank",
        bankId: 1,
        type: "Received",
        amount: 3500,
        status: "Deposited",
        lifecycleStatus: "Deposited",
        clearedDate: null,
        canClear: true,
        canUnclear: false,
        usesClearingAccounting: true,
      },
      {
        id: "receipt-102",
        rawId: 102,
        chequeNo: "CHQ-LEGACY-2",
        chequeDate: "2026-10-20",
        partyName: "Customer Beta",
        bankName: "HDFC Bank",
        bankId: 1,
        type: "Received",
        amount: 1500,
        status: "In Hand",
        lifecycleStatus: "In Hand",
        clearedDate: null,
        canClear: false,
        canUnclear: false,
        usesClearingAccounting: false,
      },
    ];

    api.getChequeRegisterReport.mockResolvedValue(mockCheques);
    api.clearIncomingCheque.mockResolvedValue({ success: true, message: "Cleared successfully" });

    render(
      <MemoryRouter>
        <ChequeReportPage kind="cheque-register" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText("CHQ-CLEAR-1").length).toBeGreaterThan(0);
      expect(screen.getAllByText("CHQ-LEGACY-2").length).toBeGreaterThan(0);
    });

    // Clear buttons exist for the eligible cheque (desktop + mobile) and not for legacy
    const clearButtons = screen.getAllByTitle("Clear Cheque");
    expect(clearButtons.length).toBe(2);

    // Click Clear Cheque
    fireEvent.click(clearButtons[0]);

    // Modal opens
    expect(screen.getByRole("dialog")).toBeDefined();
    expect(screen.getByText("Post dedicated GL clearance voucher (CCV) to update bank ledger")).toBeDefined();

    // Submit clearance
    const confirmBtn = screen.getByRole("button", { name: /Confirm Clearance/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(api.clearIncomingCheque).toHaveBeenCalledWith(101, expect.any(String));
    });
  });

  it("renders Un-clear Cheque action for cleared cheque and submits reversal", async () => {
    const mockCheques = [
      {
        id: "payment-201",
        rawId: 201,
        chequeNo: "CHQ-CLEARED-3",
        chequeDate: "2026-10-15",
        partyName: "Vendor Gamma",
        bankName: "SBI Bank",
        bankId: 2,
        type: "Issued",
        amount: 8200,
        status: "Cleared",
        lifecycleStatus: "Cleared",
        clearedDate: "2026-10-28",
        canClear: false,
        canUnclear: true,
        usesClearingAccounting: true,
      },
    ];

    api.getChequeRegisterReport.mockResolvedValue(mockCheques);
    api.unclearOutgoingCheque.mockResolvedValue({ success: true, message: "Clearance reversed" });

    render(
      <MemoryRouter>
        <ChequeReportPage kind="cheque-register" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText("CHQ-CLEARED-3").length).toBeGreaterThan(0);
    });

    const unclearButtons = screen.getAllByTitle("Un-clear Cheque");
    expect(unclearButtons.length).toBe(2);

    fireEvent.click(unclearButtons[0]);

    // Unclear modal opens
    expect(screen.getByRole("dialog")).toBeDefined();
    expect(screen.getByText("Reverse clearance voucher (CCV) and restore operational status")).toBeDefined();

    // Confirm reversal
    const confirmBtn = screen.getByRole("button", { name: /Confirm Un-clear/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(api.unclearOutgoingCheque).toHaveBeenCalledWith(201);
    });
  });
});
