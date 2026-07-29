// components/columns/ledgerVoucherColumns.ts

import type { Column } from "../../Billing/NormalTable";

export const ledgerVoucherColumns: Column<any>[] = [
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
  },

  {
    key: "type",
    label: "TYPE",
  },

  {
    key: "amount",
    label: "AMOUNT",
    render: (row) => `₹ ${row.amount}`,
  },
];
