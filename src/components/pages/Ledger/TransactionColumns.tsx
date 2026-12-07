import type { Column } from "../../Billing/NormalTable";
import { formatMoney, currencyMark } from "../../../utils/currency";

export const creditTransactionColumns: Column<any>[] = [
  { key: "sl", label: "SL" },
  { key: "date", label: "DATE" },

  {
    key: "type",
    label: "TYPE",
    render: (row) => (
      <span className="px-2 py-1 rounded text-xs bg-blue-100 text-blue-600">
        {row.type}
      </span>
    ),
  },

  { key: "remark", label: "REMARK" },
  { key: "details", label: "DETAILS" },

  {
    key: "due",
    label: "DUE",
    render: (row) => `${currencyMark()} ${formatMoney(row.due)}`,
    renderTotal: (total) => `${currencyMark()} ${formatMoney(total)}`,
  },
  {
    key: "payments",
    label: "PAYMENTS",
    render: (row) => `${currencyMark()} ${formatMoney(row.payments)}`,
    renderTotal: (total) => `${currencyMark()} ${formatMoney(total)}`,
  },
  {
    key: "creditNote",
    label: "CREDIT NOTE",
    render: (row) => `${currencyMark()} ${formatMoney(row.creditNote)}`,
    renderTotal: (total) => `${currencyMark()} ${formatMoney(total)}`,
  },
  {
    key: "balance",
    label: "BALANCE",
    render: (row) => `${currencyMark()} ${formatMoney(row.balance)}`,
    renderTotal: (total) => `${currencyMark()} ${formatMoney(total)}`,
  },
  { key: "user", label: "DESK USER ID" },
];

const creditAmountKeys = ["due", "payments", "creditNote", "balance"] as const;

export type CreditStatementRow = {
  due?: number | null;
  payments?: number | null;
  creditNote?: number | null;
  balance?: number | null;
  balanceIndeterminate?: boolean;
  isSummary?: boolean;
  [key: string]: unknown;
};

export function customerCreditTransactionColumns(
  rows: CreditStatementRow[],
): typeof creditTransactionColumns {
  return creditTransactionColumns.map((column) => {
    if (!creditAmountKeys.some((key) => key === column.key)) return column;

    const key = column.key as (typeof creditAmountKeys)[number];
    const isUnknown = (row: CreditStatementRow) =>
      row[key] == null ||
      (row.balanceIndeterminate === true && (key === "due" || key === "balance"));
    const statementRows = rows.filter((row) => !row.isSummary);
    const incomplete = statementRows.some(isUnknown);
    const hasKnown = statementRows.some((row) => !isUnknown(row));
    const knownSubtotal = statementRows.reduce(
      (sum, row) => sum + (isUnknown(row) ? 0 : Number(row[key])),
      0,
    );

    return {
      ...column,
      render: (row: CreditStatementRow) => isUnknown(row) ? "Unknown" : column.render?.(row),
      renderTotal: (total: number) =>
        incomplete
          ? hasKnown
            ? `Unknown (known subtotal ${currencyMark()} ${formatMoney(knownSubtotal)})`
            : "Unknown"
          : column.renderTotal?.(total),
    };
  });
}

export const cashTransactionColumns: Column<any>[] = [
  { key: "sl", label: "SL" },

  { key: "date", label: "DATE" },

  {
    key: "type",
    label: "TRANSACTION TYPE",
    render: (row) => (
      <span
        className={`px-2 py-1 rounded text-xs ${
          row.type === "Cash Sale"
            ? "bg-green-100 text-green-600"
            : row.type === "Cash Expense"
              ? "bg-red-100 text-red-600"
              : row.type === "Cash Receipt"
                ? "bg-blue-100 text-blue-600"
                : "bg-orange-100 text-orange-600"
        }`}
      >
        {row.type}
      </span>
    ),
  },

  { key: "details", label: "DETAILS" },

  {
    key: "payments",
    label: "PAYMENTS",
    render: (row) => (
      <span className={row.payments < 0 ? "text-red-500" : "text-blue-600"}>
        {currencyMark()} {formatMoney(row.payments)}
      </span>
    ),
    renderTotal: (total) => (
      <span className={total < 0 ? "text-red-500" : "text-blue-600"}>
        {currencyMark()} {formatMoney(total)}
      </span>
    ),
  },

  { key: "user", label: "DESK USER ID" },
];
