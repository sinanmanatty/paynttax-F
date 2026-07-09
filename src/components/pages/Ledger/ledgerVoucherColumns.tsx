// components/columns/ledgerVoucherColumns.tsx

import type { Column } from "../../Billing/NormalTable";

export type LedgerVoucherRow = {
  id: number;
  sl: number;
  dateTime: string;
  voucherNo?: string;
  amount?: number;
  type?: string;
};

export const ledgerVoucherColumns: Column<LedgerVoucherRow>[] = [
  {
    key: "sl",
    label: "SL",
  },

  {
    key: "dateTime",
    label: "DATE & TIME",
  },

  {
    key: "voucherNo",
    label: "VOUCHER NO",
    render: (row) => (
      <span className="text-blue-600 font-semibold">
        {row.voucherNo || "-"}
      </span>
    ),
  },

  {
    key: "amount",
    label: "AMOUNT",
    render: (row) => (
      <span className="font-semibold">
        ₹{" "}
        {(row.amount || 0).toLocaleString("en-IN", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}
      </span>
    ),
  },

  {
    key: "type",
    label: "TYPE",
    render: (row) => (
      <span
        className={`px-2 py-1 rounded text-xs font-semibold ${
          row.type === "Receipt"
            ? "bg-green-100 text-green-600"
            : "bg-blue-100 text-blue-600"
        }`}
      >
        {row.type || "-"}
      </span>
    ),
  },
];