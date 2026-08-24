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

export const getPurchaseReport = async (filters?: ReportDateFilter) => {
  const res = await api.get("/reports/purchase", { params: buildParams(filters) });
  return res.data.data;
};

export const getPurchaseReturnReport = async (filters?: ReportDateFilter) => {
  const res = await api.get("/reports/purchase-return", { params: buildParams(filters) });
  return res.data.data;
};

export const getSalesReport = async (filters?: ReportDateFilter) => {
  const res = await api.get("/reports/sales", { params: buildParams(filters) });
  return res.data.data;
};

export const getSalesReturnReport = async (filters?: ReportDateFilter) => {
  const res = await api.get("/reports/sales-return", { params: buildParams(filters) });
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

export const getBranchReport = async (filters?: ReportDateFilter) => {
  const res = await api.get("/reports/branch", { params: buildParams(filters) });
  return res.data.data;
};

export const getLedgerReport = async (filters?: ReportDateFilter) => {
  const res = await api.get("/reports/ledger", { params: buildParams(filters) });
  return res.data.data;
};

export const getDayBook = async (filters?: ReportDateFilter) => {
  const res = await api.get("/reports/day-book", { params: buildParams(filters) });
  return res.data.data;
};

export const getCashBook = async (filters?: ReportDateFilter) => {
  const res = await api.get("/reports/cash-book", { params: buildParams(filters) });
  return res.data.data;
};

export const getBankBook = async (filters?: ReportDateFilter) => {
  const res = await api.get("/reports/bank-book", { params: buildParams(filters) });
  return res.data.data;
};

export const getChequeRegisterReport = async (filters?: ReportDateFilter) => {
  const res = await api.get("/reports/cheque-register", { params: buildParams(filters) });
  return res.data.data;
};

export const getPdcReport = async (filters?: ReportDateFilter) => {
  const res = await api.get("/reports/pdc", { params: buildParams(filters) });
  return res.data.data;
};

export const getUserActivityReport = async (filters?: ReportDateFilter) => {
  const res = await api.get("/reports/user-activity", { params: buildParams(filters) });
  return res.data.data;
};

export const getAuditReport = async (filters?: ReportDateFilter) => {
  const res = await api.get("/reports/audit", { params: buildParams(filters) });
  return res.data.data;
};

export const getProfitAndLoss = async (filters?: ReportDateFilter) => {
  const res = await api.get("/reports/profit-loss", { params: buildParams(filters) });
  return res.data.data;
};

export const getBalanceSheet = async (asOf?: string) => {
  const res = await api.get("/reports/balance-sheet", { params: { as_of: asOf } });
  return res.data.data;
};

export const getTrialBalance = async (filters?: ReportDateFilter) => {
  const res = await api.get("/reports/trial-balance", { params: buildParams(filters) });
  return res.data.data;
};

export type RecipeConsumptionReportFilter = {
  from_date?: string;
  to_date?: string;
  raw_material_id?: number;
  stock_location_id?: number;
};

export type RecipeConsumptionFinishedGood = {
  product_id: number;
  product_name: string;
  qty_consumed: number;
};

export type RecipeConsumptionRow = {
  raw_material_id: number;
  raw_material_name: string;
  raw_material_code: string | null;
  unit: string;
  total_qty_consumed: number;
  avg_cost_rate: number;
  total_cost_value: number;
  finished_goods: RecipeConsumptionFinishedGood[];
};

export type RecipeConsumptionReport = {
  summary: {
    total_ingredient_cost: number;
    total_raw_materials_tracked: number;
    top_consumed_ingredient: { id: number; name: string; qty: number; unit: string } | null;
  };
  rows: RecipeConsumptionRow[];
};

export const getRecipeConsumptionReport = async (
  filters?: RecipeConsumptionReportFilter,
): Promise<RecipeConsumptionReport> => {
  const res = await api.get("/reports/recipe-consumption", {
    params: {
      from_date: filters?.from_date,
      to_date: filters?.to_date,
      raw_material_id: filters?.raw_material_id,
      stock_location_id: filters?.stock_location_id,
    },
  });
  return res.data.data;
};
