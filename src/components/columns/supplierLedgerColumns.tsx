import type { Column } from "../Billing/NormalTable";
import { formatMoney, currencyMark } from "../../utils/currency";

const supplierBalanceText = (balance: number) =>
  `${currencyMark()} ${formatMoney(Math.abs(balance))}${balance > 0 ? " CR" : balance < 0 ? " DR" : ""}`;

const supplierBalanceClass = (balance: number) =>
  balance > 0 ? "text-green-600" : balance < 0 ? "text-orange-500" : "text-slate-600";

// TOTAL PURCHASE - RETURNS & DEBITS - PAID + OPENING / OTHER = BALANCE (credit-positive; the
// server works the columns out so they always add up to the ledger balance).
export const supplierLedgerColumns: Column<any>[] = [
  { key: "name", label: "SUPPLIER NAME", width: "22%" },

  {
    key: "totalPurchase",
    label: "TOTAL PURCHASE",
    width: "15%",
    render: (row) => `${currencyMark()} ${formatMoney(row.totalPurchase)}`,
    renderTotal: (total) => `${currencyMark()} ${formatMoney(total)}`,
  },

  {
    key: "returns",
    label: "RETURNS & DEBITS",
    width: "15%",
    render: (row) => (
      <span className="text-orange-600">{currencyMark()} {formatMoney(Number(row.returns || 0))}</span>
    ),
    renderTotal: (total) => (
      <span className="text-orange-600">{currencyMark()} {formatMoney(Number(total || 0))}</span>
    ),
  },

  {
    key: "paid",
    label: "PAID",
    width: "15%",
    render: (row) => (
      <span className="text-green-600">{currencyMark()} {formatMoney(row.paid)}</span>
    ),
    renderTotal: (total) => (
      <span className="text-green-600">{currencyMark()} {formatMoney(total)}</span>
    ),
  },

  {
    // Opening balance, debit notes and journals on the supplier's account.
    key: "other",
    label: "OPENING / OTHER",
    width: "13%",
    render: (row) => <span className="text-slate-600">{supplierBalanceText(Number(row.other || 0))}</span>,
    renderTotal: (total) => <span className="text-slate-600">{supplierBalanceText(Number(total || 0))}</span>,
  },

  {
    key: "balance",
    label: "BALANCE",
    width: "15%",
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
