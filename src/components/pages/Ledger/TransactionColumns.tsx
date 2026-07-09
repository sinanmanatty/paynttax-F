// components/columns/TransactionColumns.tsx

import type { Column } from "../../Billing/NormalTable";

// ═════════════════════════════════════════════════════════════════════════════
// TYPES
// ═════════════════════════════════════════════════════════════════════════════

export type CashTransactionRow = {
  id: number;
  sl: number;
  date: string;
  type: string;
  details: string;
  payments: number;
  user?: string;
};

export type CreditTransactionRow = {
  id: number;
  sl: number;
  date: string;
  type: string;
  remark?: string;
  details: string;
  due?: number;
  payments: number;
  creditNote?: number;
  balance: number;
  user?: string;
};

// ═════════════════════════════════════════════════════════════════════════════
// CASH TRANSACTION COLUMNS
// ═════════════════════════════════════════════════════════════════════════════

export const cashTransactionColumns: Column<CashTransactionRow>[] = [
  {
    key: "sl",
    label: "SL",
  },

  {
    key: "date",
    label: "DATE",
  },

  {
    key: "type",
    label: "TRANSACTION TYPE",
    render: (row) => (
      <span
        className={`px-2 py-1 rounded text-xs font-semibold ${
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

  {
    key: "details",
    label: "DETAILS",
  },

  {
    key: "payments",
    label: "PAYMENTS",
    render: (row) => (
      <span
        className={`font-semibold ${
          row.payments < 0 ? "text-red-500" : "text-blue-600"
        }`}
      >
        ₹{" "}
        {Math.abs(row.payments).toLocaleString("en-IN", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}
      </span>
    ),
  },

  {
    key: "user",
    label: "DESK USER ID",
  },
];

// ═════════════════════════════════════════════════════════════════════════════
// CREDIT TRANSACTION COLUMNS
// ═════════════════════════════════════════════════════════════════════════════

export const creditTransactionColumns: Column<CreditTransactionRow>[] = [
  {
    key: "sl",
    label: "SL",
  },

  {
    key: "date",
    label: "DATE",
  },

  {
    key: "type",
    label: "TYPE",
    render: (row) => (
      <span className="px-2 py-1 rounded text-xs bg-blue-100 text-blue-600 font-semibold">
        {row.type}
      </span>
    ),
  },

  {
    key: "remark",
    label: "REMARK",
  },

  {
    key: "details",
    label: "DETAILS",
  },

  {
    key: "due",
    label: "DUE",
    render: (row) => (
      <span className="font-semibold">
        ₹{" "}
        {(row.due || 0).toLocaleString("en-IN", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}
      </span>
    ),
  },

  {
    key: "payments",
    label: "PAYMENTS",
    render: (row) => (
      <span className="font-semibold text-blue-600">
        ₹{" "}
        {row.payments.toLocaleString("en-IN", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}
      </span>
    ),
  },

  {
    key: "creditNote",
    label: "CREDIT NOTE",
    render: (row) => (
      <span>
        ₹{" "}
        {(row.creditNote || 0).toLocaleString("en-IN", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}
      </span>
    ),
  },

  {
    key: "balance",
    label: "BALANCE",
    render: (row) => (
      <span
        className={`font-semibold ${
          row.balance > 0 ? "text-orange-500" : "text-green-600"
        }`}
      >
        ₹{" "}
        {Math.abs(row.balance).toLocaleString("en-IN", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}
      </span>
    ),
  },

  {
    key: "user",
    label: "DESK USER ID",
  },
];