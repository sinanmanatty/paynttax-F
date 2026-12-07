import type { Column } from "../Billing/NormalTable";
import ReportStatusBadge from "./ReportStatusBadge";
import { computeDirectionTotals } from "../../utils/tableTotals";
import { numberLocale } from "../../utils/currency";

const formatMoney = (value: unknown) =>
  Number(value ?? 0).toLocaleString(numberLocale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const renderDirectionalAmountTotal = (_total: number, rows?: any[]) => {
  if (!rows || rows.length === 0) return "-";
  const dirTotals = computeDirectionTotals(
    rows,
    (row: any) =>
      row.status === "Cancelled" ||
      row.status === "reversed" ||
      row.isCancelled === true,
  );
  return (
    <div className="text-right text-xs font-semibold leading-tight">
      <div className="text-emerald-700">Rec: {formatMoney(dirTotals.totalReceived)}</div>
      <div className="text-blue-700">Iss: {formatMoney(dirTotals.totalIssued)}</div>
    </div>
  );
};

export const chequeRegisterColumns: Column<any>[] = [
  { key: "chequeNo", label: "Cheque No" },
  { key: "chequeDate", label: "Cheque Date" },
  { key: "partyName", label: "Party Name" },
  { key: "bankName", label: "Bank" },
  {
    key: "type",
    label: "Type",
    render: (row: any) => {
      const isReceived = row.type === "Received";
      const isIssued = row.type === "Issued";
      const badgeClass = isReceived
        ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
        : isIssued
        ? "bg-blue-50 text-blue-700 ring-blue-200"
        : "text-slate-600";
      return (
        <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${badgeClass}`}>
          {row.type || "-"}
        </span>
      );
    },
  },
  {
    key: "amount",
    label: "Amount",
    align: "right",
    render: (row: any) => formatMoney(row.amount),
    renderTotal: renderDirectionalAmountTotal,
  },
  {
    key: "status",
    label: "Status",
    render: (row: any) => <ReportStatusBadge value={row.status} />,
  },
  {
    key: "lifecycleStatus",
    label: "Lifecycle State",
    render: (row: any) => {
      const state = row.lifecycleStatus || "-";
      let badgeClass = "bg-slate-100 text-slate-700 ring-slate-200";
      if (state === "Deposited") badgeClass = "bg-amber-50 text-amber-800 ring-amber-300";
      else if (state === "Presented") badgeClass = "bg-indigo-50 text-indigo-700 ring-indigo-200";
      else if (state === "Cleared") badgeClass = "bg-emerald-50 text-emerald-700 ring-emerald-200";
      else if (state === "Cancelled") badgeClass = "bg-red-50 text-red-700 ring-red-200";
      else if (state.startsWith("In Hand")) badgeClass = "bg-sky-50 text-sky-700 ring-sky-200";
      else if (state.startsWith("Issued")) badgeClass = "bg-blue-50 text-blue-700 ring-blue-200";
      return (
        <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${badgeClass}`}>
          {state}
        </span>
      );
    },
  },
];

export const pdcReportColumns: Column<any>[] = [
  { key: "chequeNo", label: "Cheque No" },
  { key: "chequeDate", label: "Cheque Date" },
  { key: "partyName", label: "Party Name" },
  { key: "bankName", label: "Bank" },
  {
    key: "type",
    label: "Type",
    render: (row: any) => {
      const isReceived = row.type === "Received";
      const isIssued = row.type === "Issued";
      const badgeClass = isReceived
        ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
        : isIssued
        ? "bg-blue-50 text-blue-700 ring-blue-200"
        : "text-slate-600";
      return (
        <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${badgeClass}`}>
          {row.type || "-"}
        </span>
      );
    },
  },
  {
    key: "amount",
    label: "Amount",
    align: "right",
    render: (row: any) => formatMoney(row.amount),
    renderTotal: renderDirectionalAmountTotal,
  },
  { key: "dueIn", label: "Due In" },
  {
    key: "status",
    label: "Status",
    render: (row: any) => <ReportStatusBadge value={row.status} />,
  },
  {
    key: "lifecycleStatus",
    label: "Lifecycle State",
    render: (row: any) => {
      const state = row.lifecycleStatus || "-";
      let badgeClass = "bg-slate-100 text-slate-700 ring-slate-200";
      if (state === "Deposited") badgeClass = "bg-amber-50 text-amber-800 ring-amber-300";
      else if (state === "Presented") badgeClass = "bg-indigo-50 text-indigo-700 ring-indigo-200";
      else if (state === "Cleared") badgeClass = "bg-emerald-50 text-emerald-700 ring-emerald-200";
      else if (state === "Cancelled") badgeClass = "bg-red-50 text-red-700 ring-red-200";
      else if (state.startsWith("In Hand")) badgeClass = "bg-sky-50 text-sky-700 ring-sky-200";
      else if (state.startsWith("Issued")) badgeClass = "bg-blue-50 text-blue-700 ring-blue-200";
      return (
        <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${badgeClass}`}>
          {state}
        </span>
      );
    },
  },
];
