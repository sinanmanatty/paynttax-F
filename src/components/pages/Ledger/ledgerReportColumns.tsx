import type { Column } from "../../Billing/NormalTable";
import { formatBalance, currencyMark } from "../../../utils/currency";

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
    render: (row) => {
      const { text, isDebit } = formatBalance(row.payments);
      return (
        <span className={`font-semibold ${isDebit ? "text-red-500" : "text-green-600"}`}>
          {currencyMark()} {text}
        </span>
      );
    },
    renderTotal: (total) => {
      const { text, isDebit } = formatBalance(total);
      return (
        <span className={`font-semibold ${isDebit ? "text-red-500" : "text-green-600"}`}>
          {currencyMark()} {text}
        </span>
      );
    },
  },

  {
    key: "userId",
    label: "DESK USER ID",
  },
];
