import type { Column } from "../Billing/NormalTable";
import { currencyCode, formatMoney as groupedAmount } from "../../utils/currency";

const formatMoney = (value: unknown) => `${groupedAmount(Number(value || 0))} ${currencyCode()}`;

const branchReportColumns: Column<any>[] = [
  { key: "date", label: "DATE" },
  { key: "branchName", label: "BRANCH NAME" },
  { key: "invoiceCount", label: "INVOICES" },
  { key: "salesReturnCount", label: "SALES RETURNS" },
  {
    key: "totalSales",
    label: "TOTAL SALES",
    render: (row) => formatMoney(row.totalSales),
  },
  {
    key: "totalReturns",
    label: "TOTAL RETURNS",
    render: (row) => formatMoney(row.totalReturns),
  },
  {
    key: "netSales",
    label: "NET SALES",
    render: (row) => formatMoney(row.netSales),
  },
];

/** Fees collected for others (a municipality fee) are in none of the sales figures: they get a column when there are any. */
export const branchColumnsFor = (rows: { collectedFees?: number }[]): Column<any>[] =>
  rows.some((row) => Number(row.collectedFees ?? 0) !== 0)
    ? [...branchReportColumns, { key: "collectedFees", label: "COLLECTED FEES", render: (row) => formatMoney(row.collectedFees) }]
    : branchReportColumns;

export default branchReportColumns;
