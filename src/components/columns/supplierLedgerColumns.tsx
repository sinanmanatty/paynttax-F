import type { Column } from "../Billing/NormalTable";
import { formatMoney } from "../../utils/currency";

const supplierBalanceText = (balance: number) =>
  `₹ ${formatMoney(Math.abs(balance))}${balance > 0 ? " CR" : balance < 0 ? " DR" : ""}`;

const supplierBalanceClass = (balance: number) =>
  balance > 0 ? "text-green-600" : balance < 0 ? "text-orange-500" : "text-slate-600";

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
    render: (row) => (
      <span className={supplierBalanceClass(row.balance)}>
        {supplierBalanceText(row.balance)}
      </span>
    ),
    renderTotal: (total) => (
      <span className={supplierBalanceClass(total)}>
        {supplierBalanceText(total)}
      </span>
    ),
  },
];
