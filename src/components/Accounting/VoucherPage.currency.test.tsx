import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

let mockTenantCurrency = "INR";

vi.mock("react-router-dom", () => ({
  useNavigate: () => vi.fn(),
  useLocation: () => ({ state: null }),
}));
vi.mock("../layout/Layout", () => ({ default: ({ children }: any) => <div>{children}</div> }));
vi.mock("../common/Breadcrumb", () => ({ default: () => null }));
vi.mock("../common/ModuleTabs", () => ({ default: () => null }));
vi.mock("../common/RightDrawer", () => ({ default: () => null }));
vi.mock("../common/DeleteConfirmPopup", () => ({ default: () => null }));
vi.mock("../creation/LedgerForm", () => ({ default: () => null }));
vi.mock("./MoreVoucherInfoDrawer", () => ({ default: () => null }));
vi.mock("../Billing/sharedMoreInfo", () => ({
  getSharedMoreInfo: () => ({ employee_id: "" }),
  updateSharedMoreInfo: vi.fn(),
}));
vi.mock("../../store/authStore", () => ({
  useAuthStore: (selector: any) => selector({ user: "tester", userId: 1 }),
}));
vi.mock("../../context/PrintModalContext", () => ({ usePrintModal: () => ({ openPrintForm: vi.fn() }) }));
vi.mock("../../utils/printCompanyProfile", () => ({
  createBasePrintSnapshot: vi.fn(async () => ({})),
  getTenantCurrency: vi.fn(async () => mockTenantCurrency),
}));
vi.mock("../../services/creations/employeeService", () => ({ getEmployees: vi.fn(async () => ({ data: [] })) }));
vi.mock("../../services/creations/ledgerService", () => ({
  getAllLedgers: vi.fn(async () => ({ data: { data: [] } })),
  getPaymentModeLedgers: vi.fn(async () => ({ data: { data: [] } })),
  createLedger: vi.fn(),
}));
vi.mock("../../services/creations/bankService", () => ({
  getBanks: vi.fn(async () => ({ data: { data: [] } })),
  updateBank: vi.fn(),
}));
vi.mock("../../services/accounting/voucherService", () => ({
  createAccountingVoucher: vi.fn(),
  getNextAccountingVoucherNo: vi.fn().mockResolvedValue({ data: { data: { voucher_no: "V-123" } } }),
}));

import PaymentPage from "../../pages/accounting/PaymentPage";
import ReceiptPage from "../../pages/accounting/ReceiptPage";
import JournalPage from "../../pages/accounting/JournalPage";

describe("VoucherPage - Currency Display Correction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1. Payment Voucher displays Indian Rupee, 1 INR, and 0.00 INR when tenant is INR", async () => {
    mockTenantCurrency = "INR";
    render(<PaymentPage />);

    await waitFor(() => {
      expect(screen.getByText("Indian Rupee")).toBeTruthy();
      expect(screen.getByText("Exchange Rate (1 INR)")).toBeTruthy();
      expect(screen.getByText(/0\.00 INR/)).toBeTruthy();
    });
    expect(screen.queryByText(/0\.00 USD/)).toBeNull();
  });

  it("2. Receipt Voucher displays UAE Dirham, 1 AED, and 0.00 AED when tenant is AED", async () => {
    mockTenantCurrency = "AED";
    render(<ReceiptPage />);

    await waitFor(() => {
      expect(screen.getByText("UAE Dirham")).toBeTruthy();
      expect(screen.getByText("Exchange Rate (1 AED)")).toBeTruthy();
      expect(screen.getByText(/0\.00 AED/)).toBeTruthy();
    });
  });

  it("3. Journal Voucher displays Saudi Riyal, 1 SAR, and 0.00 SAR when tenant is SAR", async () => {
    mockTenantCurrency = "SAR";
    render(<JournalPage />);

    await waitFor(() => {
      expect(screen.getByText("Saudi Riyal")).toBeTruthy();
      expect(screen.getByText("Exchange Rate (1 SAR)")).toBeTruthy();
      expect(screen.getByText(/0\.00 SAR/)).toBeTruthy();
    });
  });

  it("4. Payment Voucher displays US Dollar, 1 USD, and 0.00 USD when tenant is USD", async () => {
    mockTenantCurrency = "USD";
    render(<PaymentPage />);

    await waitFor(() => {
      expect(screen.getByText("US Dollar")).toBeTruthy();
      expect(screen.getByText("Exchange Rate (1 USD)")).toBeTruthy();
      expect(screen.getByText(/0\.00 USD/)).toBeTruthy();
    });
  });
});
