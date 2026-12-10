import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getAllCustomers: vi.fn(),
  getCustomerById: vi.fn(),
  getAllSuppliers: vi.fn(),
  getSupplierById: vi.fn(),
  getReceiptsByCustomer: vi.fn(),
  getPaymentsBySupplier: vi.fn(),
  getExpenses: vi.fn(),
  getPettyCashFunds: vi.fn(),
  getEmployeeSelection: vi.fn(),
  getEmployees: vi.fn(),
  getAllLedgers: vi.fn(),
  getPaymentModeLedgers: vi.fn(),
  getBanks: vi.fn(),
  createAccountingVoucher: vi.fn(),
  getAccountingVouchers: vi.fn(),
}));

vi.mock("../../components/layout/Layout", () => ({
  default: ({ children }: any) => <div>{children}</div>,
}));
vi.mock("../../components/common/Breadcrumb", () => ({ default: () => null }));
vi.mock("../../components/common/ModuleTabs", () => ({ default: () => null }));
vi.mock("../../components/common/RightDrawer", () => ({
  default: ({ open, title, children }: any) =>
    open ? (
      <div data-testid="drawer">
        <h3>{title}</h3>
        {children}
      </div>
    ) : null,
}));
vi.mock("../../components/common/DeleteConfirmPopup", () => ({ default: () => null }));
vi.mock("../../components/pages/Ledger/ReceiptForm", () => ({
  default: ({ type, data }: any) => (
    <div data-testid="bill-wise-receipt-form">
      {type}:{data?.id}:{data?.name}:{data?.balance}
    </div>
  ),
}));
vi.mock("../../services/creations/customerService", () => ({
  getAllCustomers: mocks.getAllCustomers,
  getCustomerById: mocks.getCustomerById,
}));
vi.mock("../../services/creations/supplierService", () => ({
  getAllSuppliers: mocks.getAllSuppliers,
  getSupplierById: mocks.getSupplierById,
}));
vi.mock("../../services/billing/ledgerService", () => ({
  getReceipts: vi.fn().mockResolvedValue({ data: { data: [] } }),
  getPayments: vi.fn().mockResolvedValue({ data: { data: [] } }),
  getReceiptsByCustomer: mocks.getReceiptsByCustomer,
  getPaymentsBySupplier: mocks.getPaymentsBySupplier,
  cancelReceipt: vi.fn(),
  cancelPayment: vi.fn(),
}));
vi.mock("../../services/billing/shiftService", () => ({
  getExpenses: mocks.getExpenses,
  getPettyCashFunds: mocks.getPettyCashFunds,
  createExpense: vi.fn(),
  cancelExpense: vi.fn(),
}));
vi.mock("../../services/creations/employeeService", () => ({
  getEmployeeSelection: mocks.getEmployeeSelection,
  getEmployees: mocks.getEmployees,
}));
vi.mock("../../services/creations/ledgerService", () => ({
  getAllLedgers: mocks.getAllLedgers,
  getPaymentModeLedgers: mocks.getPaymentModeLedgers,
  createLedger: vi.fn(),
}));
vi.mock("../../services/creations/accountGroupService", () => ({
  getAccountGroups: vi.fn(async () => ({ data: { data: [] } })),
}));
vi.mock("../../services/creations/bankService", () => ({
  getBanks: mocks.getBanks,
  updateBank: vi.fn(),
}));
vi.mock("../../services/accounting/voucherService", () => ({
  createAccountingVoucher: mocks.createAccountingVoucher,
  getNextAccountingVoucherNo: vi.fn().mockResolvedValue({ data: { data: { voucher_no: "JV-0001" } } }),
  getAccountingVouchers: mocks.getAccountingVouchers,
  getAccountingVoucherById: vi.fn(),
  cancelAccountingVoucher: vi.fn(),
}));
vi.mock("../../services/billing/creditNoteService", () => ({
  getAllCreditNotes: vi.fn().mockResolvedValue({ data: { data: [] } }),
}));
vi.mock("../../services/billing/salesReturnService", () => ({
  getAllSalesReturns: vi.fn().mockResolvedValue({ data: { data: [] } }),
}));
vi.mock("../../context/PrintModalContext", () => ({
  usePrintModal: () => ({ openPrintForm: vi.fn() }),
}));
vi.mock("../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: { printMode: "regular", askPrinterType: false }, saveStatus: "idle" }),
}));
vi.mock("../../utils/printCompanyProfile", () => ({
  createBasePrintSnapshot: vi.fn(async () => ({})),
  getTenantCurrency: vi.fn(async () => "INR"),
}));

import BillWiseSettlementDrawer from "../../components/Accounting/BillWiseSettlementDrawer";
import PettyCashPage from "./PettyCashPage";
import AccountingVoucherReportPage from "../reports/AccountingVoucherReportPage";
import PaymentPage from "./PaymentPage";
import { useAuthStore } from "../../store/authStore";

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ role: "user", user: "testmanager", userId: 11, permissions: ["PAYMENT", "RECEIPT", "JOURNAL", "CREDIT_NOTE", "PETTY_CASH"] } as any);
  mocks.getExpenses.mockResolvedValue({ data: { data: [] } });
  mocks.getPettyCashFunds.mockResolvedValue({
    data: {
      data: [
        { id: 142, name: "Petty Cash", kind: "fund", is_default: true, balance: 0 },
        { id: 29, name: "Cash in Hand (general)", kind: "general", balance: null },
      ],
    },
  });
});

afterEach(() => cleanup());

describe("Accounting QA fixes", () => {
  it("BillWiseSettlementDrawer lets staff pick a supplier and maps Dr-Cr payable balance for ReceiptForm", async () => {
    mocks.getAllSuppliers.mockResolvedValue({ data: { success: true, data: [{ id: 3, ledger_name: "ABC traders", status: "Active" }] } });
    mocks.getSupplierById.mockResolvedValue({ data: { success: true, data: { id: 3, ledger_name: "ABC traders", current_ledger_balance: -500 } } });
    mocks.getPaymentsBySupplier.mockResolvedValue({ data: { success: true, data: [] } });

    render(<BillWiseSettlementDrawer open={true} mode="supplier" onClose={vi.fn()} />);

    const trigger = await screen.findByText("Search supplier...");
    fireEvent.click(trigger);
    fireEvent.click(await screen.findByText("ABC traders"));

    await waitFor(() => {
      expect(screen.getByTestId("bill-wise-receipt-form").textContent).toBe("supplier:3:ABC traders:500");
    });
  });

  it("PettyCashPage hides Replenish Fund for non-admin staff, loads backoffice expenses, and selects Cash in Hand when fund balance is 0", async () => {
    render(
      <MemoryRouter>
        <PettyCashPage />
      </MemoryRouter>,
    );

    await waitFor(() =>
      expect(mocks.getExpenses).toHaveBeenCalledWith(expect.objectContaining({ fund: "backoffice" })),
    );
    expect(screen.queryByText("Replenish Fund")).toBeNull();
    expect(
      screen.getByText((_, el) => el?.tagName === "P" && /select Cash in Hand/i.test(el.textContent || "")),
    ).toBeTruthy();

    fireEvent.click(screen.getByText("Add Expense"));
    const paidFromTrigger = (await screen.findByLabelText("Paid From")) as HTMLButtonElement;
    expect(paidFromTrigger.textContent).toContain("Cash in Hand (general)");
  });

  it("PettyCashPage still renders Replenish Fund for admin", async () => {
    useAuthStore.setState({ role: "admin", permissions: ["ALL"] } as any);
    render(
      <MemoryRouter>
        <PettyCashPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Replenish Fund")).toBeTruthy();
  });

  it("AccountingVoucherReportPage renders Payment Report with rows and totals", async () => {
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    mocks.getBanks.mockResolvedValue({ data: { data: [] } });
    mocks.getAccountingVouchers.mockResolvedValue({
      data: {
        data: [
          {
            id: 270,
            voucher_no: "PY-000009",
            voucher_date: today,
            status: "posted",
            grand_total: 500,
            lines: [
              { entry_type: "Debit", ledger_name: "ABC traders" },
              { entry_type: "Credit", ledger_name: "BANK" },
            ],
          },
        ],
      },
    });
    render(
      <MemoryRouter initialEntries={["/report/payment-report"]}>
        <AccountingVoucherReportPage
          voucherType="payment"
          title="Payment Report"
          subtitle="Saved payment vouchers"
          breadcrumbType="payment_report"
          createRoute="/accounting/payment"
          permission="PAYMENT"
        />
      </MemoryRouter>,
    );

    expect((await screen.findAllByText("PY-000009")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("ABC traders").length).toBeGreaterThan(0);
  });

  it("PaymentPage shows Settle Supplier Bill, exposes bank-linked ledgers, and defaults employee via getEmployeeSelection", async () => {
    mocks.getEmployeeSelection.mockResolvedValue({
      data: { data: { employee_id: 11, employees: [{ id: 11, name: "Test Manager" }] } },
    });
    mocks.getAllLedgers.mockImplementation(async (includeBanks?: boolean) => ({
      data: {
        data: includeBanks
          ? [
              { id: 95, ledger_name: "ABC traders", status: "Active" },
              { id: 88, ledger_name: "SBI", bank_id: 2, status: "Active", list_in_payment_mode: true },
            ]
          : [{ id: 95, ledger_name: "ABC traders", status: "Active" }],
      },
    }));
    mocks.getPaymentModeLedgers.mockResolvedValue([]);
    mocks.getBanks.mockResolvedValue({ data: { data: [{ id: 2, name: "State Bank of India", is_primary: true, payment_eligible: true }] } });
    mocks.createAccountingVoucher.mockResolvedValue({ data: { data: { voucher_no: "PY-0011" } } });

    render(
      <MemoryRouter>
        <PaymentPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Settle Supplier Bill")).toBeTruthy();
    await waitFor(() => expect(mocks.getEmployeeSelection).toHaveBeenCalled());

    const ledgerSearch = document.querySelector('input[placeholder="Ledger Name"]') as HTMLInputElement;
    fireEvent.focus(ledgerSearch);
    fireEvent.change(ledgerSearch, { target: { value: "SBI" } });
    expect(await screen.findByText("SBI")).toBeTruthy();
  });
});
