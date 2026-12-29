import api from "../api/api";

export interface DashboardKpis {
  /** Net sales, as on Profit & Loss: without tax, collected fees and rounding, sales returns taken off. */
  todaySales: number;
  /** What was taken off for returns, by the same rule. */
  todayReturns: number;
  todayTax: number;
  /** Fees collected for others (a municipality fee): in the bills and in the money received, but no sales. */
  todayFees: number;
  todayRoundOff: number;
  /** sales + tax + fees + rounding: what customers were asked for, on credit too. */
  todayBilled: number;
  todayBillCount: number;
  todayCollection: number;
  pendingDues: number;
  pendingInvoiceCount: number;
  lowStockCount: number | null;
  activeUsers: number;
}

export interface DashboardCashFlow {
  cash: number;
  bank: number;
  upiCard: number;
  receipts: number;
  payments: number;
  net: number;
}

export interface DashboardKotStatus {
  occupiedTables: number;
  totalTables: number;
  new: number;
  preparing: number;
  ready: number;
  served: number;
}

export interface DashboardAlert {
  title: string;
  detail: string;
  severity: "High" | "Medium" | "Low";
}

export interface DashboardActivityItem {
  time: string;
  title: string;
  amount: number;
}

export interface DashboardTrendPoint {
  label: string;
  date: string;
  /** All without tax. */
  sales: number;
  salesReturn: number;
  purchase: number;
  purchaseReturn: number;
}

export interface AdminDashboardData {
  scope?: { branchId: number | null; unavailableMetrics: string[]; unassignedDues?: number; duesExcludedInvoices?: number };
  kpis: DashboardKpis;
  cashFlow: DashboardCashFlow;
  kotStatus: DashboardKotStatus;
  alerts: DashboardAlert[];
  recentActivity: DashboardActivityItem[];
  salesTrend: DashboardTrendPoint[];
}

export interface UnassignedLegacyPurchaseSummary {
  label: string;
  branchId: null;
  purchaseCount: number;
  postedPurchaseCount: number;
  postedPurchaseTotal: number;
}

export interface UserDashboardData {
  /** This user's buying and money work today (purchase and accounts staff). Absent from an older server. */
  work?: {
    purchaseCount: number;
    purchaseTotal: number;
    purchaseReturnCount: number;
    purchaseReturnTotal: number;
    receiptCount: number;
    receiptTotal: number;
    paymentCount: number;
    paymentTotal: number;
  };
  kpis: {
    mySales: number;
    myReturns: number;
    myTax: number;
    myFees: number;
    myRoundOff: number;
    myBilled: number;
    myBillCount: number;
    openInvoiceCount: number;
    pendingAmount: number;
    collectedToday: number;
    customerCount: number;
    averageBill: number;
    quotationCount: number;
    salesOrderCount: number;
    salesReturnCount: number;
    paidInvoiceCount: number;
  };
  periodSummary: {
    weekSales: number;
    monthSales: number;
    topCustomer: {
      name: string;
      billCount: number;
      amount: number;
    };
  };
  invoiceStatus: {
    draft: number;
    posted: number;
    paidToday: number;
    open: number;
  };
  alerts: DashboardAlert[];
  recentActivity: DashboardActivityItem[];
}

export type DashboardTrendRange = "today" | "week" | "month" | "year";

export interface DashboardTrendResponse {
  range: DashboardTrendRange;
  trend: DashboardTrendPoint[];
}

export type DashboardBranchScope = number | "all" | null;
const branchParams = (scope: DashboardBranchScope) =>
  scope === "all" ? { scope: "all" } : typeof scope === "number" ? { branch_id: scope } : {};

export const getAdminDashboard = (scope: DashboardBranchScope = null) =>
  api.get<{ success: boolean; data: AdminDashboardData }>("/dashboard/admin", { params: branchParams(scope) });

export const getUnassignedLegacyPurchaseSummary = () =>
  api.get<{ success: boolean; data: UnassignedLegacyPurchaseSummary }>("/dashboard/admin/unassigned-legacy");

export const getUserDashboard = () =>
  api.get<{ success: boolean; data: UserDashboardData }>("/dashboard/user");

export const getDashboardTrend = (range: DashboardTrendRange, scope: DashboardBranchScope = null) =>
  api.get<{ success: boolean; data: DashboardTrendResponse }>(
    "/dashboard/admin/trend",
    { params: { range, ...branchParams(scope) } },
  );
