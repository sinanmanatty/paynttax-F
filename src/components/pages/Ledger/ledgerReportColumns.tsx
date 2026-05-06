import type { Column } from "../../Billing/NormalTable";

export const ledgerReportColumns: Column<any>[] = [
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
        ₹ {row.payments}
      </span>
    ),
  },

  {
    key: "userId",
    label: "DESK USER ID",
  },
];