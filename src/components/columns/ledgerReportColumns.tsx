import type { Column } from "../Billing/NormalTable";

export const ledgerReportColumns: Column<any>[] = [
  { key: "date", label: "DATE" },
  { key: "voucherNo", label: "VOUCHER NO" },
  { key: "voucherType", label: "VOUCHER TYPE" },
  { key: "ledgerName", label: "LEDGER NAME" },

  {
    key: "debit",
    label: "DEBIT",
    render: (row) => (row.debit ? `₹ ${row.debit}` : "-"),
  },
  {
    key: "credit",
    label: "CREDIT",
    render: (row) => (row.credit ? `₹ ${row.credit}` : "-"),
  },
  {
    key: "balance",
    label: "BALANCE",
    render: (row) => (
      <span
        className={row.balanceType === "CR" ? "text-red-500" : "text-green-600"}
      >
        ₹ {row.balance} {row.balanceType}
      </span>
    ),
  },
];
