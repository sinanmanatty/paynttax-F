import type { Column } from "../Billing/NormalTable";
import { currencyMark, numberLocale } from "../../utils/currency";

const formatMoney = (value: unknown) =>
  Number(value ?? 0).toLocaleString(numberLocale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// negative closing balance = overdrawn/credit balance -> "Cr", else normal
// debit balance -> "Dr" (standard bank/cash-book convention).
const renderClosing = (amount: unknown) => {
  const n = Number(amount ?? 0);
  const isCredit = n < 0;
  return (
    <span className={isCredit ? "font-semibold text-red-600" : "font-semibold"}>
      {currencyMark()} {formatMoney(Math.abs(n))} {isCredit ? "Cr" : "Dr"}
    </span>
  );
};

const bankBookColumns: Column<any>[] = [
  { key: "ledger", label: "Ledger" },
  {
    key: "openingBalance",
    label: "Opening Balance",
    render: (row: any) => `${currencyMark()} ${formatMoney(row.openingBalance)}`,
    renderTotal: (total) => `${currencyMark()} ${formatMoney(total)}`,
  },
  {
    key: "debit",
    label: "Debit",
    render: (row: any) => `${currencyMark()} ${formatMoney(row.debit)}`,
    renderTotal: (total) => `${currencyMark()} ${formatMoney(total)}`,
  },
  {
    key: "credit",
    label: "Credit",
    render: (row: any) => `${currencyMark()} ${formatMoney(row.credit)}`,
    renderTotal: (total) => `${currencyMark()} ${formatMoney(total)}`,
  },
  {
    key: "closingBalance",
    label: "Closing Balance",
    render: (row: any) => renderClosing(row.closingBalance),
    renderTotal: (total) => renderClosing(total),
  },
];

export default bankBookColumns;
