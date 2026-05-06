import type { Column } from "../../Billing/NormalTable";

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

  { key: "due", label: "DUE" },
  { key: "payments", label: "PAYMENTS" },
  { key: "creditNote", label: "CREDIT NOTE" },
  { key: "balance", label: "BALANCE" },
  { key: "user", label: "DESK USER ID" },
];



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
      <span
        className={
          row.payments < 0 ? "text-red-500" : "text-blue-600"
        }
      >
        ₹ {row.payments}
      </span>
    ),
  },

  { key: "user", label: "DESK USER ID" },
];