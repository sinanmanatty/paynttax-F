import type { Column } from "../Billing/NormalTable";
import { currencyCode } from "../../utils/currency";

const formatMoney = (value: unknown) => `${Number(value || 0).toFixed(2)} ${currencyCode()}`;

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

export default branchReportColumns;
