// @vitest-environment jsdom
// User-wise Report and Counter & Shift Report (2026-12-25): each person's work, and each counter shift with its
// cash count, opened row by row down to the documents and the Z report.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { useAuthStore } from "../../store/authStore";

const api = vi.hoisted(() => ({
  getUserWiseReport: vi.fn(),
  getUserWiseDocuments: vi.fn(),
  getCounterShiftReport: vi.fn(),
  getTillShift: vi.fn(),
}));

vi.mock("../../services/reports/reportsService", () => ({
  getUserWiseReport: (...args: any[]) => api.getUserWiseReport(...args),
  getUserWiseDocuments: (...args: any[]) => api.getUserWiseDocuments(...args),
  getReportErrorMessage: () => "Failed to load report",
}));
vi.mock("../../services/billing/tillService", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../services/billing/tillService")>()),
  getCounterShiftReport: (...args: any[]) => api.getCounterShiftReport(...args),
  getTillShift: (...args: any[]) => api.getTillShift(...args),
}));
vi.mock("../../utils/printCompanyProfile", () => ({ usePrintCompanyProfile: () => ({ companyName: "Test Shop" }) }));
vi.mock("../../context/PrintModalContext", () => ({ usePrintModal: () => ({ openPrintForm: vi.fn() }) }));
vi.mock("../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: { askPrinterType: false }, currentTemplate: "modern", defaultPrinterType: "regular",
    saveStatus: "idle" }),
}));
vi.mock("../../components/layout/Layout", () => ({ default: ({ children }: any) => <div>{children}</div> }));
vi.mock("../../components/common/Breadcrumb", () => ({ default: () => null }));
vi.mock("react-hot-toast", () => ({ default: { success: vi.fn(), error: vi.fn() } }));

import UserWiseReportPage from "./UserWiseReportPage";
import CounterShiftReportPage from "./CounterShiftReportPage";

const figure = (count = 0, total = 0) => ({ count, total });
const person = (extra: Record<string, unknown>) => ({
  key: "user:7", role: "user", id: 7, name: "cashier1", full_name: "Anu", branch: "Main", status: "Active",
  sales: figure(), cancelled_bills: figure(), sales_returns: figure(), purchases: figure(), purchase_returns: figure(),
  receipts: figure(), payments: figure(), vouchers: figure(), credit_notes: figure(), debit_notes: figure(),
  stock_adjustments: figure(), petty_cash: figure(), shifts: figure(), tenders: {}, cash_refunds: 0, voucher_types: {},
  shift_variance: 0, ...extra,
});
const shift = (extra: Record<string, unknown> = {}) => ({
  id: 41, counter_id: 1, counter_name: "Counter 1", counter_code: "C1", branch_id: 1, opened_by: 7,
  opened_by_role: "user", opened_by_name: "cashier1", opening_float: 500, opened_at: "2026-12-26T03:30:00",
  closed_by: 7, closed_by_name: "cashier1", closing_counted: 650, expected_cash: 655, running_expected_cash: 655,
  variance: -5, closed_at: "2026-12-26T12:00:00", status: "closed", notes: null, bills: 3, sales_total: 420,
  cancelled_bills: 0, tenders: { CASH: 220, UPI: 200 }, cash_sales: 220, credit_sales: 0, refund_count: 1,
  refund_total: 15, cash_refunds: 15, cash_in: 100, cash_out: 150, payouts: 0, ...extra,
});

const rowOf = (text: string) => screen.getAllByText(text)[0].closest("tr") as HTMLElement;
const openRow = (text: string) => {
  const buttons = within(rowOf(text)).getAllByRole("button");
  fireEvent.click(buttons[buttons.length - 1]);
};

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ role: "admin", permissions: ["AUDIT_REPORT"] });
});
afterEach(cleanup);

describe("User-wise Report", () => {
  it("lists each person's work and opens a figure down to its documents", async () => {
    api.getUserWiseReport.mockResolvedValue({
      users: [
        person({ key: "admin:2", role: "admin", id: 2, name: "Admin", full_name: undefined, branch: null }),
        person({ sales: figure(2, 56.7), tenders: { CASH: 36.7, CREDIT: 20 }, receipts: figure(0, 0), shifts: figure(1, 0),
          shift_variance: -5 }),
      ],
      totals: {},
    });
    api.getUserWiseDocuments.mockResolvedValue([
      { id: 101, type: "invoice", no: "INV-0101", date: "2026-12-26", party: "Cash Sale", amount: 36.7, status: "posted",
        detail: "CASH", counter: "Counter 1" },
    ]);
    render(<MemoryRouter><UserWiseReportPage /></MemoryRouter>);
    await waitFor(() => expect(screen.getAllByText("cashier1 (Anu)").length).toBeGreaterThan(0));
    expect(api.getUserWiseReport).toHaveBeenCalledWith(expect.objectContaining({ from_date: expect.any(String) }));
    const row = rowOf("cashier1 (Anu)");
    expect(within(row).getByText("56.70")).toBeTruthy();
    expect(within(row).getByText("36.70")).toBeTruthy();
    openRow("cashier1 (Anu)");
    fireEvent.click((await screen.findAllByRole("button", { name: /^Bills/ }))[0]);
    expect((await screen.findAllByText("INV-0101")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Counter 1").length).toBeGreaterThan(0);
    expect(api.getUserWiseDocuments).toHaveBeenCalledWith(expect.objectContaining({ user: "user:7", kind: "sales" }));
    expect(screen.getAllByText(/Difference/).length).toBeGreaterThan(0);
  });
});

describe("Counter & Shift Report", () => {
  it("shows every shift with its cash count, the counter totals and the Z report", async () => {
    api.getCounterShiftReport.mockResolvedValue({
      shifts: [shift()],
      by_counter: [{ counter_id: 1, counter_name: "Counter 1", counter_code: "C1", shifts: 1, bills: 3, sales_total: 420,
        cash_sales: 220, refund_total: 15, variance: -5 }],
    });
    api.getTillShift.mockResolvedValue(shift({ cash_movements: [
      { id: 1, type: "drop", amount: 150, reason: "To safe", created_at: "2026-12-26T08:00:00", created_by: "cashier1", cancelled: false },
    ] }));
    render(<MemoryRouter><CounterShiftReportPage /></MemoryRouter>);
    await waitFor(() => expect(screen.getAllByText("Counter 1 (C1)").length).toBeGreaterThan(0));
    expect(screen.getByText(/Cash difference/)).toBeTruthy();
    const row = rowOf("Counter 1 (C1)");
    expect(within(row).getByText("650.00")).toBeTruthy();
    expect(within(row).getByText("-5.00")).toBeTruthy();
    openRow("Counter 1 (C1)");
    expect((await screen.findAllByText(/To safe/)).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/short by 5.00/).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: /Print Z report/ }).length).toBeGreaterThan(0);
  });
});
