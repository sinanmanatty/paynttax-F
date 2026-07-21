// components/columns/bankBookColumns.tsx
import type { Column } from "../Billing/NormalTable";

const bankBookColumns: Column<any>[] = [
  { key: "date", label: "Date" },
  { key: "voucherType", label: "Voucher Type" },
  { key: "voucherNo", label: "Voucher No" },
  { key: "particulars", label: "Particulars" },
  { key: "mode", label: "Mode" },
  { key: "debit", label: "Bank In" },
  { key: "credit", label: "Bank Out" },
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

export default bankBookColumns;