import type { Column } from "../Billing/NormalTable";
import { formatMoney } from "../../utils/currency";

// `currency` is the company's configured currency (usePrintCompanyProfile),
// never a hardcoded "₹"; empty until the profile has resolved.
const withCurrency = (currency: string, value: unknown) => `${currency} ${formatMoney(value)}`.trim();

// negative closing balance = overdrawn/credit balance -> "Cr", else normal
// debit balance -> "Dr" (standard bank/cash-book convention).
const renderClosing = (currency: string, amount: unknown) => {
  const n = Number(amount ?? 0);
  const isCredit = n < 0;
  return (
    <span className={isCredit ? "font-semibold text-red-600" : "font-semibold"}>
      {withCurrency(currency, Math.abs(n))} {isCredit ? "Cr" : "Dr"}
    </span>
  );
};

const cashBookColumns = (currency: string): Column<any>[] => [
  { key: "ledger", label: "Ledger" },
  {
    key: "openingBalance",
    label: "Opening Balance",
    render: (row: any) => withCurrency(currency, row.openingBalance),
    renderTotal: (total) => withCurrency(currency, total),
  },
  {
    key: "debit",
    label: "Debit",
    render: (row: any) => withCurrency(currency, row.debit),
    renderTotal: (total) => withCurrency(currency, total),
  },
  {
    key: "credit",
    label: "Credit",
    render: (row: any) => withCurrency(currency, row.credit),
    renderTotal: (total) => withCurrency(currency, total),
  },
  {
    key: "closingBalance",
    label: "Closing Balance",
    render: (row: any) => renderClosing(currency, row.closingBalance),
    renderTotal: (total) => renderClosing(currency, total),
  },
];

export default cashBookColumns;
