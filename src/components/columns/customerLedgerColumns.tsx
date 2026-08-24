import type { Column } from "../Billing/NormalTable";
import { formatMoney, formatBalance } from "../../utils/currency";

export const customerLedgerColumns: Column<any>[] = [
  { key: "name", label: "CUSTOMER NAME", width: "26%" },

  {
    key: "totalSale",
    label: "TOTAL SALE",
    width: "20%",
    render: (row) => `₹ ${formatMoney(row.totalSale)}`,
    renderTotal: (total) => `₹ ${formatMoney(total)}`,
  },

  {
    key: "received",
    label: "RECEIVED",
    width: "20%",
    render: (row) => (
      <span className="text-green-600">₹ {formatMoney(row.received)}</span>
    ),
    renderTotal: (total) => (
      <span className="text-green-600">₹ {formatMoney(total)}</span>
    ),
  },

  {
    key: "balance",
    label: "BALANCE",
    width: "20%",
    render: (row) => {
      const { text, isDebit } = formatBalance(row.balance);
      return (
        <span className={isDebit ? "text-red-500" : "text-green-600"}>
          ₹ {text}
        </span>
      );
    },
    renderTotal: (total) => {
      const { text, isDebit } = formatBalance(total);
      return (
        <span className={isDebit ? "text-red-500" : "text-green-600"}>
          ₹ {text}
        </span>
      );
    },
  },
];
