// services/reportsService.ts
import api from "../../api/api";

export type ReportDateFilter = {
  from_date?: string;
  to_date?: string;
  ledger_name?: string;
  ledger_id?: number;
  include_pdc?: boolean;
};

const buildParams = (f?: ReportDateFilter) => ({
  from_date: f?.from_date,
  to_date: f?.to_date,
  ledger_name: f?.ledger_name,
  ledger_id: f?.ledger_id,
  include_pdc: f?.include_pdc,
});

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

export const getTaxReport = async (filters?: ReportDateFilter) => {
  const res = await api.get("/reports/tax", { params: buildParams(filters) });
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
