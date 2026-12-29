// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

// Two bills: 200 of food, 10 service charge, 7 municipality fee, 10.50 VAT, 0.50 rounding = 228. One dish (100 + 5 VAT) and the fee went back.
const { today, cashFlow } = vi.hoisted(() => ({
  today: "2026-12-29", cashFlow: { cash: 58, bank: 0, upiCard: 0, receipts: 58, payments: 0, net: 58 },
}));
vi.mock("../../services/dashboardService", () => ({
  getAdminDashboard: vi.fn().mockResolvedValue({ data: { data: {
    kpis: { todaySales: 110, todayReturns: 100, todayTax: 5.5, todayFees: 0, todayRoundOff: 0.5, todayBilled: 116, todayBillCount: 2,
      todayCollection: 58, pendingDues: 58, pendingInvoiceCount: 1, lowStockCount: 0, activeUsers: 1 },
    cashFlow, kotStatus: { occupiedTables: 0, totalTables: 0, new: 0, preparing: 0, ready: 0, served: 0 }, alerts: [], recentActivity: [],
    salesTrend: [{ label: "Mon", date: "2026-12-28", sales: 0, salesReturn: 30, purchase: 50, purchaseReturn: 0 },
      { label: "Tue", date: today, sales: 210, salesReturn: 100, purchase: 0, purchaseReturn: 20 }],
  } } }),
  getUserDashboard: vi.fn().mockResolvedValue({ data: { data: {
    kpis: { mySales: 1100, myReturns: 0, myTax: 57, myFees: 28, myRoundOff: 0, myBilled: 1185, myBillCount: 1, openInvoiceCount: 0, pendingAmount: 0,
      collectedToday: 0, customerCount: 0, averageBill: 1100, quotationCount: 0, salesOrderCount: 0, salesReturnCount: 0, paidInvoiceCount: 0 },
    periodSummary: { weekSales: 0, monthSales: 0, topCustomer: { name: "-", billCount: 0, amount: 0 } },
    invoiceStatus: { draft: 0, posted: 0, paidToday: 0, open: 0 }, alerts: [], recentActivity: [],
  } } }),
  getDashboardTrend: vi.fn(),
  getUnassignedLegacyPurchaseSummary: vi.fn().mockRejectedValue(new Error("none")),
}));
const reports = vi.hoisted(() => ({ salesReturns: vi.fn(), purchaseReturns: vi.fn() }));
vi.mock("../../services/reports/reportsService", async (orig) => ({
  ...(await orig<object>()),
  getPurchaseReturnReport: reports.purchaseReturns.mockResolvedValue([{ purchaseReturnDate: today, netAmount: 23.6 }]),
  getSalesReturnReport: reports.salesReturns.mockResolvedValue([]),
}));
vi.mock("../layout/Layout", () => ({ default: ({ children }: { children: unknown }) => <div>{children as never}</div> }));
vi.mock("./AdminBranchSelector.jsx", () => ({ default: () => null }));
vi.mock("./AdminFinancialPosition", () => ({ default: () => null }));
import DashboardLayout from "./DashboardLayout";
import { dashboardConfig } from "../../config/dashboardConfig";
import { useAuthStore } from "../../store/authStore";

afterEach(cleanup);
const open = (role: "admin" | "user") => render(
  <MemoryRouter><DashboardLayout config={dashboardConfig[role]} variant={role} /></MemoryRouter>);
const breakdown = async () => {
  const box = await screen.findByTestId("sales-breakdown");
  return within(box).getAllByRole("term").map((term) => `${term.textContent} ${term.nextElementSibling?.textContent}`);
};

describe("sales on the dashboard", () => {
  it("headlines net sales and leads from there to the total billed", async () => {
    open("admin");
    expect(await breakdown()).toEqual(["Tax Collected 5.50", "Round Off 0.50", "Total Billed 116.00"]);
    const card = screen.getByText("Net Sales Today").parentElement as HTMLElement;
    expect(within(card).getByText("110.00")).toBeTruthy();
    expect(within(card).getByText("2 bills, less 100.00 returned, without tax")).toBeTruthy();
  });

  it("compares the money received with the total billed, tax included, and not with net sales", async () => {
    open("admin");
    expect(await screen.findByText("50%")).toBeTruthy();                              // 58 of 116, not 53% of 110
  });

  it("takes returns from the server, by the same rule as sales, also on a day that had only returns", async () => {
    open("admin");
    expect((await screen.findByText(/^Gross: 210\.00/)).textContent).toBeTruthy();
    expect(screen.getByText(/^Returns: 130\.00/)).toBeTruthy();
    expect(screen.getByText(/^Net: 80\.00/)).toBeTruthy();
    expect(screen.getByText(/Sales are without tax\.$/)).toBeTruthy();
    expect(reports.salesReturns).not.toHaveBeenCalled();
  });

  it("counts purchases by the rule of sales: without tax, returns from the server and not from the report", async () => {
    open("admin");
    expect((await screen.findByText(/^Gross: 50\.00/)).textContent).toBeTruthy();
    expect(screen.getByText(/^Returns: 20\.00/)).toBeTruthy();
    expect(screen.getByText(/^Net: 30\.00/)).toBeTruthy();
    expect(screen.getByText(/Purchases are without tax\.$/)).toBeTruthy();
    expect(reports.purchaseReturns).not.toHaveBeenCalled();
  });

  it("shows a cashier the same parts, with the fees collected for others", async () => {
    open("user");
    expect(await breakdown()).toEqual(["Tax Collected 57.00", "Collected Fees 28.00", "Total Billed 1,185.00"]);
    expect(screen.getByText("1 bill, without tax")).toBeTruthy();
  });

  it("keeps the sales cards for a restaurant cashier who also enters receipts", async () => {
    useAuthStore.setState({ permissions: ["KOT", "RECEIPT"] });
    open("user");
    expect(await screen.findByText("My Net Sales Today")).toBeTruthy();
    cleanup();
    useAuthStore.setState({ permissions: ["RECEIPT"] });                              // an accountant bills nothing
    open("user");
    expect(await screen.findByText("Alerts")).toBeTruthy();
    expect(screen.queryByText("My Net Sales Today")).toBeNull();
    useAuthStore.setState({ permissions: [] });
  });
});
