// services/reportsService.ts
import api from "../../api/api";

export type ReportDateFilter = {
  from_date?: string;
  to_date?: string;
  ledger_name?: string;
  ledger_id?: number;
  bank_id?: number;
  include_pdc?: boolean;
};

const buildParams = (f?: ReportDateFilter) => ({
  from_date: f?.from_date,
  to_date: f?.to_date,
  ledger_name: f?.ledger_name,
  ledger_id: f?.ledger_id,
  bank_id: f?.bank_id,
  include_pdc: f?.include_pdc,
});

export function getReportErrorMessage(error: any, fallback = "Failed to load report") {
  const status = error?.response?.status;
  const detail = error?.response?.data?.detail || error?.response?.data?.message;

  if (detail) return String(detail);
  if (status === 401) return "Your session has expired. Please login again.";
  if (status === 403) return "You do not have permission to view this report.";
  if (status === 404) return "Report endpoint was not found.";
  if (status >= 500) return "Server error while loading this report.";
  if (error?.message === "Network Error") return "Cannot connect to the server.";

  return fallback;
}

const scopedParams = (filters: ReportDateFilter | undefined, scope: number | "all" | null, userId?: number) => ({
  ...buildParams(filters),
  ...(userId ? { user_id: userId } : {}),
  ...(scope === "all" ? { scope: "all" }
    : typeof scope === "number" ? { branch_id: scope } : { scope: "default" }),
});

type StatementScope = number | "all" | null | undefined;
// Whose books (2026-12-26): undefined leaves it to the server (a branch user's own branch, the whole company for the
// admin); a value is the admin's branch picker (null = the default branch).
const statementParams = (filters: ReportDateFilter | undefined, scope: StatementScope) =>
  scope === undefined ? buildParams(filters) : scopedParams(filters, scope);

export const getPurchaseReport = async (filters?: ReportDateFilter, scope: number | "all" | null = null, userId?: number) => {
  const res = await api.get("/reports/purchase", { params: scopedParams(filters, scope, userId) });
  return res.data.data;
};

export const getPurchaseReturnReport = async (filters?: ReportDateFilter, scope: number | "all" | null = null, userId?: number) => {
  const res = await api.get("/reports/purchase-return", { params: scopedParams(filters, scope, userId) });
  return res.data.data;
};

export const getSalesReport = async (filters?: ReportDateFilter, scope: number | "all" | null = null, userId?: number) => {
  const res = await api.get("/reports/sales", { params: scopedParams(filters, scope, userId) });
  return res.data.data;
};

export type ItemSalesRow = {
  productId: number | null; itemName: string; itemCode: string; category: string; unit: string; openItem: boolean; bills: number;
  soldQty: number; returnQty: number; netQty: number; grossAmount: number; discount: number; returnAmount: number;
  netSales: number; tax: number; total: number; sharePercent: number;
};
export type ItemSalesReport = { rows: ItemSalesRow[]; totals: { netSales: number; tax: number; total: number; orderCharges: number; collectedFees: number } };

export const getItemSalesReport = async (filters?: ReportDateFilter, scope: number | "all" | null = null): Promise<ItemSalesReport> => {
  const res = await api.get("/reports/item-sales", { params: scopedParams(filters, scope) });
  return res.data.data;
};

export type OffersReportFilter = ReportDateFilter & {
  campaign_id?: number;
  offer_type?: string;
  product_id?: number;
  customer_id?: number;
};

export const getOffersReport = async (filters?: OffersReportFilter) => {
  const res = await api.get("/reports/offer-impact", { params: filters });
  return res.data.data;
};

export const getSalesReturnReport = async (filters?: ReportDateFilter, scope: number | "all" | null = null, userId?: number) => {
  const res = await api.get("/reports/sales-return", { params: scopedParams(filters, scope, userId) });
  return res.data.data;
};

export const getOutputTaxReport = async (filters?: ReportDateFilter) => {
  const res = await api.get("/reports/output-tax", { params: buildParams(filters) });
  return res.data.data;
};

export const getInputTaxReport = async (filters?: ReportDateFilter) => {
  const res = await api.get("/reports/input-tax", { params: buildParams(filters) });
  return res.data.data;
};

export type TaxSummaryReportFilter = {
  from_date?: string;
  to_date?: string;
  tax_model_id?: number;
  tax_id?: number;
  component_id?: number;
  country?: string;
};

export const getTaxSummaryReport = async (filters?: TaxSummaryReportFilter) => {
  const res = await api.get("/reports/tax-summary", {
    params: {
      from_date: filters?.from_date,
      to_date: filters?.to_date,
      tax_model_id: filters?.tax_model_id,
      tax_id: filters?.tax_id,
      component_id: filters?.component_id,
      country: filters?.country,
    },
  });
  return res.data.data;
};

export const getBranchReport = async (filters?: ReportDateFilter, scope: number | "all" | null = null) => {
  const branchScope = scope === "all" ? { scope: "all" }
    : typeof scope === "number" ? { branch_id: scope } : { scope: "default" };
  const res = await api.get("/reports/branch", { params: { ...buildParams(filters), ...branchScope } });
  return res.data.data;
};

export const getLedgerReport = async (filters?: ReportDateFilter, scope?: StatementScope) => {
  const res = await api.get("/reports/ledger", { params: statementParams(filters, scope) });
  return res.data.data;
};

export const getDayBook = async (filters?: ReportDateFilter, scope?: StatementScope) => {
  const res = await api.get("/reports/day-book", { params: statementParams(filters, scope) });
  return res.data.data;
};

export const getCashBook = async (filters?: ReportDateFilter, scope?: StatementScope) => {
  const res = await api.get("/reports/cash-book", { params: statementParams(filters, scope) });
  return res.data.data;
};

export const getBankBook = async (filters?: ReportDateFilter, scope?: StatementScope) => {
  const res = await api.get("/reports/bank-book", { params: statementParams(filters, scope) });
  return res.data.data;
};

export const getChequeRegisterReport = async (filters?: ReportDateFilter, scope?: StatementScope) => {
  const res = await api.get("/reports/cheque-register", { params: statementParams(filters, scope) });
  return res.data.data;
};

export const getPdcReport = async (filters?: ReportDateFilter, scope?: StatementScope) => {
  const res = await api.get("/reports/pdc", { params: statementParams(filters, scope) });
  return res.data.data;
};

export const getUserActivityReport = async (filters?: ReportDateFilter) => {
  const res = await api.get("/reports/user-activity", { params: buildParams(filters) });
  return res.data.data;
};

/** What each person did in the date range (2026-12-25). */
export const getUserWiseReport = async (filters: { from_date: string; to_date: string }) => {
  const res = await api.get("/reports/user-wise", { params: filters });
  return res.data.data as { users: any[]; totals: Record<string, { count: number; total: number }> };
};

/** The documents behind one figure of the user-wise report. */
export const getUserWiseDocuments = async (params: { from_date: string; to_date: string; user: string; kind: string }) => {
  const res = await api.get("/reports/user-wise/documents", { params });
  return res.data.data as any[];
};

export const getAuditReport = async (filters?: ReportDateFilter) => {
  const res = await api.get("/reports/audit", { params: buildParams(filters) });
  return res.data.data;
};

export const getProfitAndLoss = async (filters?: ReportDateFilter, scope?: StatementScope) => {
  const res = await api.get("/reports/profit-loss", { params: statementParams(filters, scope) });
  return res.data.data;
};

export const getBalanceSheet = async (asOf?: string, scope?: StatementScope) => {
  const branch = scope === undefined ? {} : scopedParams(undefined, scope);
  const res = await api.get("/reports/balance-sheet", { params: { as_of: asOf, ...branch } });
  return res.data.data;
};

export const getTrialBalance = async (filters?: ReportDateFilter, scope?: StatementScope) => {
  const res = await api.get("/reports/trial-balance", { params: statementParams(filters, scope) });
  return res.data.data;
};

