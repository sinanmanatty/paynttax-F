// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

const { today, cashFlow } = vi.hoisted(() => ({
  today: "2026-12-28", cashFlow: { cash: 122.7, bank: 0, upiCard: 0, receipts: 122.7, payments: 0, net: 122.7 },
}));
vi.mock("../../services/dashboardService", () => ({
  getAdminDashboard: vi.fn().mockResolvedValue({ data: { data: {
    kpis: { todaySales: 115.7, todayFees: 7, todayBillCount: 1, todayCollection: 122.7, pendingDues: 0, pendingInvoiceCount: 0, lowStockCount: 0, activeUsers: 1 },
    cashFlow, kotStatus: { occupiedTables: 0, totalTables: 0, new: 0, preparing: 0, ready: 0, served: 0 }, alerts: [], recentActivity: [],
    salesTrend: [{ label: "Mon", date: today, sales: 115.7, purchase: 0 }],
  } } }),
  getUserDashboard: vi.fn().mockResolvedValue({ data: { data: {
    kpis: { mySales: 115.7, myFees: 0, myBillCount: 1, openInvoiceCount: 0, pendingAmount: 0, collectedToday: 0, customerCount: 0, averageBill: 0, quotationCount: 0, salesOrderCount: 0, salesReturnCount: 0, paidInvoiceCount: 0 },
    periodSummary: { weekSales: 0, monthSales: 0, topCustomer: { name: "-", billCount: 0, amount: 0 } },
    invoiceStatus: { draft: 0, posted: 0, paidToday: 0, open: 0 }, alerts: [], recentActivity: [],
  } } }),
  getDashboardTrend: vi.fn(),
  getUnassignedLegacyPurchaseSummary: vi.fn().mockRejectedValue(new Error("none")),
}));
vi.mock("../../services/reports/reportsService", async (orig) => ({
  ...(await orig<object>()),
  getPurchaseReturnReport: vi.fn().mockResolvedValue([]),
  // 20.70 went back, 7.00 of it the fee; and a return of nothing but a fee.
  getSalesReturnReport: vi.fn().mockResolvedValue([
    { salesReturnDate: today, netAmount: 20.7, collectedFees: 7 }, { salesReturnDate: today, netAmount: 7, collectedFees: 7 }]),
}));
vi.mock("../layout/Layout", () => ({ default: ({ children }: { children: unknown }) => <div>{children as never}</div> }));
vi.mock("./AdminBranchSelector.jsx", () => ({ default: () => null }));
vi.mock("./AdminFinancialPosition", () => ({ default: () => null }));
import DashboardLayout from "./DashboardLayout";
import { dashboardConfig } from "../../config/dashboardConfig";

afterEach(cleanup);
const open = (role: "admin" | "user") => render(
  <MemoryRouter><DashboardLayout config={dashboardConfig[role]} variant={role} /></MemoryRouter>);

describe("dashboard with fees collected for others", () => {
  it("names the fees beside today's sales, and counts them as billed when it compares with the money received", async () => {
    open("admin");
    expect(await screen.findByText("1 bill, collected fees 7.00 apart")).toBeTruthy();
    expect(screen.getAllByText("115.70").length).toBeGreaterThan(0);
    expect(screen.getByText("100%")).toBeTruthy();                                    // 122.70 received of 122.70 billed, not 106%
    expect((await screen.findByText(/^Returns: 13\.70/)).textContent).toBeTruthy();   // the fees given back are no sales return
    expect(screen.getByText(/^Net: 102\.00/)).toBeTruthy();
  });

  it("says nothing about fees when there are none", async () => {
    open("user");
    expect(await screen.findByText("1 bill created")).toBeTruthy();
  });
});
