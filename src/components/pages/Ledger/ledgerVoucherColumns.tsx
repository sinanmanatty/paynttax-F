// components/columns/ledgerVoucherColumns.ts

import type { Column } from "../../Billing/NormalTable";
import { currencyMark } from "../../../utils/currency";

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
    render: (row) => `${currencyMark()} ${row.amount}`,
  },
];
