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

type ChargeAmounts = { additionalCharges?: number; collectedFees?: number };

const CHARGE_COLUMNS = [
  { key: "additionalCharges", label: "ADDITIONAL CHARGES" },
  { key: "collectedFees", label: "COLLECTED FEES" },
] as const;

// Net Value holds goods only. Charges the restaurant keeps (packaging, delivery) and fees it collects for others (a
// municipality fee, no sales) stand beside it, or a row would not add up to its Net Amount. Each column is shown only
// when a listed document has such an amount.
export const withChargeColumns = <T extends ChargeAmounts>(columns: Column<T>[], rows: ChargeAmounts[]): Column<T>[] => {
  const used = CHARGE_COLUMNS.filter(({ key }) => rows.some((row) => Number(row[key] ?? 0) !== 0));
  if (used.length === 0) return columns;
  const at = columns.findIndex((column) => column.key === "netValue") + 1;
  return [
    ...columns.slice(0, at),
    ...used.map(({ key, label }): Column<T> => ({
      key, label, render: (row) => reportMoney(row[key]), renderTotal: (total) => reportMoney(total),
    })),
    ...columns.slice(at),
  ];
};

export const salesColumnsFor = (rows: ChargeAmounts[]) => withChargeColumns(salesReportColumns, rows);

/** The money columns of a sales or sales return list, for totals, sorting and print. */
export const salesMoneyKeys = ["netValue", "additionalCharges", "collectedFees", "taxAmount", "netAmount"];
