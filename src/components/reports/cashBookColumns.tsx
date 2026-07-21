// components/columns/cashBookColumns.tsx
import type { Column } from "../Billing/NormalTable";

const cashBookColumns: Column<any>[] = [
  { key: "date", label: "Date" },
  { key: "voucherType", label: "Voucher Type" },
  { key: "voucherNo", label: "Voucher No" },
  { key: "particulars", label: "Particulars" },
  { key: "debit", label: "Cash In" },
  { key: "credit", label: "Cash Out" },
  {
    key: "balance",
    label: "Balance",
    render: (row: any) => (
      <span className={row.balance < 0 ? "text-red-600 font-medium" : "font-medium"}>
        {row.balance}
      </span>
    ),
  },
];

export default cashBookColumns;