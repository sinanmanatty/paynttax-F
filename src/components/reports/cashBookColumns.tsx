import type { Column } from "../Billing/NormalTable";

const formatMoney = (value: unknown) =>
  Number(value ?? 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const cashBookColumns: Column<any>[] = [
  { key: "ledger", label: "Ledger" },
  {
    key: "openingBalance",
    label: "Opening Balance",
    render: (row: any) => formatMoney(row.openingBalance),
  },
  {
    key: "debit",
    label: "Debit",
    render: (row: any) => formatMoney(row.debit),
  },
  {
    key: "credit",
    label: "Credit",
    render: (row: any) => formatMoney(row.credit),
  },
  {
    key: "closingBalance",
    label: "Closing Balance",
    render: (row: any) => {
      const amount = Number(row.closingBalance ?? 0);
      return (
        <span className={amount < 0 ? "font-semibold text-red-600" : "font-semibold"}>
          {formatMoney(Math.abs(amount))}
        </span>
      );
    },
  },
];

export default cashBookColumns;
