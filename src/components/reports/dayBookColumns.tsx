// components/columns/dayBookColumns.tsx
// ⚠️ Assumes Column<any> supports `render` — verify against your actual
// Billing/NormalTable.tsx Column type and adjust if it uses `format` instead.
import type { Column } from "../Billing/NormalTable";

const typeColor: Record<string, string> = {
  "Sales Invoice": "bg-green-50 text-green-700",
  "Purchase": "bg-blue-50 text-blue-700",
  "Sales Return": "bg-orange-50 text-orange-700",
  "Purchase Return": "bg-red-50 text-red-700",
  "Receipt": "bg-teal-50 text-teal-700",
  "Payment": "bg-purple-50 text-purple-700",
  "Journal": "bg-gray-100 text-gray-700",
};

const dayBookColumns: Column<any>[] = [
  { key: "date", label: "Date" },
  {
    key: "voucherType",
    label: "Voucher Type",
    render: (row: any) => (
      <span
        className={`px-2 py-0.5 rounded text-xs font-medium ${
          typeColor[row.voucherType] ?? "bg-gray-100 text-gray-700"
        }`}
      >
        {row.voucherType}
      </span>
    ),
  },
  { key: "voucherNo", label: "Voucher No" },
  { key: "party", label: "Party" },
  { key: "mode", label: "Mode" },
  { key: "debit", label: "Debit" },
  { key: "credit", label: "Credit" },
  { key: "narration", label: "Narration" },
];

export default dayBookColumns;