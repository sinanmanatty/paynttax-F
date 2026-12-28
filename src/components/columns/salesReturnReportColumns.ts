import type { Column } from "../Billing/NormalTable";
import type { SalesReturnRow } from "../../types/reportsPageType";
import { currencyDecimals } from "../../utils/money";
import { withChargeColumns } from "./salesReportColumns";

const reportMoney = (value: unknown) => (Number(value ?? 0) || 0).toFixed(currencyDecimals());

export const salesReturnReportColumns: Column<SalesReturnRow>[] = [
  { key: "salesReturnNo", label: "SALES RETURN NO" },
  { key: "salesReturnDate", label: "SALES RETURN DATE" },
  { key: "invoiceNo", label: "INVOICE NO" },
  { key: "invoiceDate", label: "INVOICE DATE" },
  { key: "customerName", label: "CUSTOMER NAME" },
  { key: "payMode", label: "PAY MODE" },
  { key: "netValue", label: "NET VALUE", render: (row) => reportMoney(row.netValue), renderTotal: (total) => reportMoney(total) },
  { key: "taxAmount", label: "TAX AMOUNT", render: (row) => reportMoney(row.taxAmount), renderTotal: (total) => reportMoney(total) },
  { key: "netAmount", label: "NET AMOUNT", render: (row) => reportMoney(row.netAmount), renderTotal: (total) => reportMoney(total) },
];

export const salesReturnColumnsFor = (rows: { additionalCharges?: number; collectedFees?: number }[]) =>
  withChargeColumns(salesReturnReportColumns, rows);
