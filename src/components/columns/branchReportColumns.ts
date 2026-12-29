import type { Column } from "../Billing/NormalTable";
import { currencyCode, formatMoney as groupedAmount } from "../../utils/currency";

const formatMoney = (value: unknown) => `${groupedAmount(Number(value || 0))} ${currencyCode()}`;

const money = (key: string, label: string): Column<any> => ({ key, label, render: (row) => formatMoney(row[key]) });

const activity: Column<any>[] = [
  { key: "date", label: "DATE" },
  { key: "branchName", label: "BRANCH NAME" },
  { key: "invoiceCount", label: "INVOICES" },
  { key: "salesReturnCount", label: "SALES RETURNS" },
];

/** Net sales come first; tax, fees collected for others and rounding lead from there to what the customers were billed. */
const figures = [
  { key: "totalSales", label: "SALES EXCL. TAX" },
  { key: "totalReturns", label: "RETURNS EXCL. TAX" },
  { key: "netSales", label: "NET SALES" },
  { key: "taxCollected", label: "TAX COLLECTED" },
  { key: "collectedFees", label: "COLLECTED FEES", onlyWhenAny: true },
  { key: "roundOff", label: "ROUND OFF", onlyWhenAny: true },
  { key: "totalBilled", label: "TOTAL BILLED" },
];

export const branchMoneyKeys = figures.map((figure) => figure.key);

/** Fees and rounding get a column when there are any; most branches have neither. */
export const branchColumnsFor = (rows: Record<string, unknown>[]): Column<any>[] => [
  ...activity,
  ...figures
    .filter(({ key, onlyWhenAny }) => !onlyWhenAny || rows.some((row) => Number(row[key] ?? 0) !== 0))
    .map(({ key, label }) => money(key, label)),
];
