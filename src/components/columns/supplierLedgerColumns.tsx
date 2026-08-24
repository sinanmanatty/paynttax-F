import type { Column } from "../Billing/NormalTable";
import { formatMoney, formatBalance } from "../../utils/currency";

export const supplierLedgerColumns: Column<any>[] = [
  { key: "name", label: "SUPPLIER NAME", width: "26%" },

  {
    key: "totalPurchase",
    label: "TOTAL PURCHASE",
    width: "20%",
    render: (row) => `₹ ${formatMoney(row.totalPurchase)}`,
    renderTotal: (total) => `₹ ${formatMoney(total)}`,
  },

  {
    key: "paid",
    label: "PAID",
    width: "20%",
    render: (row) => (
      <span className="text-green-600">₹ {formatMoney(row.paid)}</span>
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
        <span className={isDebit ? "text-orange-500" : "text-green-600"}>
          ₹ {text}
        </span>
      );
    },
    renderTotal: (total) => {
      const { text, isDebit } = formatBalance(total);
      return (
        <span className={isDebit ? "text-orange-500" : "text-green-600"}>
          ₹ {text}
        </span>
      );
    },
  },
];
