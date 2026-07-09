// components/columns/ledgerReportColumns.tsx

import type { Column } from "../Billing/NormalTable";

export type LedgerReportRow = {
  id: number;
  sl: number;
  date: string;
  transactionType: string;
  details: string;
  payments: number;
  userId?: string;
};

export const ledgerReportColumns: Column<LedgerReportRow>[] = [
  {
    key: "sl",
    label: "SL",
  },

  {
    key: "date",
    label: "DATE",
  },

  {
    key: "transactionType",
    label: "TRANSACTION TYPE",
    render: (row) => (
      <span className="text-xs font-semibold text-blue-600">
        {row.transactionType}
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
      <span className="font-semibold text-blue-700">
        ₹{" "}
        {row.payments.toLocaleString("en-IN", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}
      </span>
    ),
  },

  {
    key: "userId",
    label: "DESK USER ID",
  },
];