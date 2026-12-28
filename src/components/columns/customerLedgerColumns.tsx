import type { Column } from "../Billing/NormalTable";
import { formatMoney, formatBalance, currencyMark } from "../../utils/currency";

const signedText = (amount: number) => {
  const { text } = formatBalance(Number(amount || 0));
  return `${currencyMark()} ${text}`;
};

// TOTAL SALE - RETURNS & CREDITS - RECEIVED + OPENING / OTHER = BALANCE (the server works the
// columns out so they always add up to the ledger balance).
export const customerLedgerColumns: Column<any>[] = [
  { key: "name", label: "CUSTOMER NAME", width: "22%" },

  {
    key: "totalSale",
    label: "TOTAL SALE",
    width: "15%",
    render: (row) => `${currencyMark()} ${formatMoney(row.totalSale)}`,
    renderTotal: (total) => `${currencyMark()} ${formatMoney(total)}`,
  },

  {
    key: "returns",
    label: "RETURNS & CREDITS",
    width: "15%",
    render: (row) => (
      <span className="text-orange-600">{currencyMark()} {formatMoney(Number(row.returns || 0))}</span>
    ),
    renderTotal: (total) => (
      <span className="text-orange-600">{currencyMark()} {formatMoney(Number(total || 0))}</span>
    ),
  },

  {
    key: "received",
    label: "RECEIVED",
    width: "15%",
    render: (row) => (
      <span className="text-green-600">{currencyMark()} {formatMoney(row.received)}</span>
    ),
    renderTotal: (total) => (
      <span className="text-green-600">{currencyMark()} {formatMoney(total)}</span>
    ),
  },

  {
    // Opening balance, debit notes and journals on the customer's account.
    key: "other",
    label: "OPENING / OTHER",
    width: "13%",
    render: (row) => <span className="text-slate-600">{signedText(row.other)}</span>,
    renderTotal: (total) => <span className="text-slate-600">{signedText(total)}</span>,
  },

  {
    key: "balance",
    label: "BALANCE",
    width: "15%",
    render: (row) => {
      const { text, isDebit } = formatBalance(row.balance);
      return (
        <span className={isDebit ? "text-red-500" : "text-green-600"}>
          {currencyMark()} {text}
        </span>
      );
    },
    renderTotal: (total) => {
      const { text, isDebit } = formatBalance(total);
      return (
        <span className={isDebit ? "text-red-500" : "text-green-600"}>
          {currencyMark()} {text}
        </span>
      );
    },
  },
];
