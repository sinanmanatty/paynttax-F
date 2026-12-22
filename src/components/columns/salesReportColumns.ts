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

const additionalChargesColumn: Column<SalesReportRow> = {
  key: "additionalCharges",
  label: "ADDITIONAL CHARGES",
  render: (row) => reportMoney(row.additionalCharges),
  renderTotal: (total) => reportMoney(total),
};

// Net Value excludes POS Additional Charges (packaging, delivery), so a row with a charge does not add up to Net
// Amount without this column. It is shown only when the listed sales actually carry one.
export const salesColumnsFor = (rows: { additionalCharges?: number }[]): Column<SalesReportRow>[] => {
  if (!rows.some((row) => Number(row.additionalCharges ?? 0) !== 0)) return salesReportColumns;
  const at = salesReportColumns.findIndex((column) => column.key === "netValue") + 1;
  return [...salesReportColumns.slice(0, at), additionalChargesColumn, ...salesReportColumns.slice(at)];
};
