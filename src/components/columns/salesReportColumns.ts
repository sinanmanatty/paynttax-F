import type { Column } from "../Billing/NormalTable";
import type { SalesReportRow } from "../../types/reportsPageType";
import { currencyDecimals } from "../../utils/money";

const reportMoney = (value: unknown) => (Number(value ?? 0) || 0).toFixed(currencyDecimals());

export const salesReportColumns: Column<SalesReportRow>[] = [
  { key: "invoiceNo", label: "INVOICE NO" },
  { key: "invoiceDate", label: "INVOICE DATE" },
  { key: "createdTime", label: "CREATED TIME" },
  { key: "customerName", label: "CUSTOMER NAME" },
  { key: "stockLocation", label: "STOCK LOCATION" },
  { key: "paymentMode", label: "PAYMENT MODE" },
  { key: "paymentStatus", label: "PAYMENT STATUS" },
  { key: "netValue", label: "NET VALUE", render: (row) => reportMoney(row.netValue), renderTotal: (total) => reportMoney(total) },
  { key: "taxAmount", label: "TAX AMOUNT", render: (row) => reportMoney(row.taxAmount), renderTotal: (total) => reportMoney(total) },
  { key: "netAmount", label: "NET AMOUNT", render: (row) => reportMoney(row.netAmount), renderTotal: (total) => reportMoney(total) },
];
