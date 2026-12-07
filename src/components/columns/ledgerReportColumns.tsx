import type { Column } from "../Billing/NormalTable";
import { currencyCode } from "../../utils/currency";

const formatMoney = (value: unknown) => {
  const amount = Number(value || 0);
  return amount ? `${amount.toFixed(2)} ${currencyCode()}` : "-";
};

export const ledgerReportColumns: Column<any>[] = [
  { key: "date", label: "DATE" },
  { key: "createdTime", label: "CREATED TIME" },
  { key: "voucherNo", label: "VOUCHER NO" },
  { key: "voucherType", label: "VOUCHER TYPE" },
  {
    key: "ledgerName",
    label: "LEDGER NAME",
    render: (row) => (
      <span className={row.isSummary ? "font-bold text-[#102c57]" : ""}>
        {row.ledgerName}
      </span>
    ),
  },
  {
    key: "debit",
    label: "DEBIT",
    render: (row) => formatMoney(row.debit),
  },
  {
    key: "credit",
    label: "CREDIT",
    render: (row) => formatMoney(row.credit),
  },
  {
    key: "balance",
    label: "BALANCE",
    render: (row) =>
      row.balance !== undefined && row.balance !== null
        ? `${Number(row.balance).toFixed(2)} ${row.balanceType ?? ""}`
        : "-",
  },
];
