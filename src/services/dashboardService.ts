import api from "../api/api";

export interface DashboardKpis {
  todaySales: number;
  todayBillCount: number;
  todayCollection: number;
  pendingDues: number;
  pendingInvoiceCount: number;
  lowStockCount: number;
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
  sales: number;
  purchase: number;
}

export interface AdminDashboardData {
  kpis: DashboardKpis;
  cashFlow: DashboardCashFlow;
  kotStatus: DashboardKotStatus;
  alerts: DashboardAlert[];
  recentActivity: DashboardActivityItem[];
  salesTrend: DashboardTrendPoint[];
}

export interface UserDashboardData {
  kpis: {
    mySales: number;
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

export const getAdminDashboard = () =>
  api.get<{ success: boolean; data: AdminDashboardData }>("/dashboard/admin");

export const getUserDashboard = () =>
  api.get<{ success: boolean; data: UserDashboardData }>("/dashboard/user");

export const getDashboardTrend = (range: DashboardTrendRange) =>
  api.get<{ success: boolean; data: DashboardTrendResponse }>(
    "/dashboard/admin/trend",
    { params: { range } },
  );
