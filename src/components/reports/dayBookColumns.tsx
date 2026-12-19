// components/columns/dayBookColumns.tsx
// ⚠️ Assumes Column<any> supports `render` — verify against your actual
// Billing/NormalTable.tsx Column type and adjust if it uses `format` instead.
import type { Column } from "../Billing/NormalTable";
import { formatMoney as formatAmount } from "../../utils/currency";
import { moneyTolerance } from "../../utils/money";

// `currency` is the company's configured currency (usePrintCompanyProfile),
// never India-specific formatting; empty until the profile has resolved.
const formatMoney = (value: unknown, currency: string, showZero = false) => {
  const amount = Number(value ?? 0);
  if (!showZero && Math.abs(amount) < moneyTolerance()) return "";

  return `${currency} ${formatAmount(amount)}`.trim();
};

const typeColor: Record<string, string> = {
  SALE: "bg-green-50 text-green-700",
  PURCHASE: "bg-blue-50 text-blue-700",
  SALES_RETURN: "bg-orange-50 text-orange-700",
  PURCHASE_RETURN: "bg-red-50 text-red-700",
  RECEIPT: "bg-teal-50 text-teal-700",
  PAYMENT: "bg-purple-50 text-purple-700",
  JOURNAL: "bg-gray-100 text-gray-700",
};

const dayBookColumns = (currency: string): Column<any>[] => [
  { key: "date", label: "Date" },
  { key: "voucherNo", label: "Voucher No" },
  {
    key: "voucherType",
    label: "Voucher Type",
    render: (row: any) => (
      row.isSummary ? "" :
      <span
        className={`px-2 py-0.5 rounded text-xs font-medium ${
          typeColor[row.voucherType] ?? "bg-gray-100 text-gray-700"
        }`}
      >
        {row.voucherType}
      </span>
    ),
  },
  {
    key: "ledgerName",
    label: "Ledger Name",
    render: (row: any) => (
      <span className={row.isSummary ? "font-bold text-[#102c57]" : ""}>
        {row.ledgerName}
      </span>
    ),
  },
  {
    key: "debit",
    label: "Debit",
    render: (row: any) => formatMoney(row.debit, currency),
  },
  {
    key: "credit",
    label: "Credit",
    render: (row: any) => formatMoney(row.credit, currency),
  },
  {
    key: "balance",
    label: "Balance",
    render: (row: any) => {
      const hasBalance = row.balance !== undefined && row.balance !== null;
      return hasBalance ? (
        <span className={row.balanceType === "Cr" ? "text-red-600" : "text-[#102c57]"}>
          {formatMoney(row.balance, currency, true)} {row.balanceType}
        </span>
      ) : "";
    },
  },
  { key: "narration", label: "Narration" },
];

export default dayBookColumns;
