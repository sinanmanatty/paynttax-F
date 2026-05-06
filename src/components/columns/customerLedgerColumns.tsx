import type { Column } from "../Billing/NormalTable";

export const customerLedgerColumns: Column<any>[] = [
  { key: "name", label: "CUSTOMER NAME" },

  {
    key: "totalSale",
    label: "TOTAL SALE",
    render: (row) => `₹ ${row.totalSale}`,
  },

  {
    key: "received",
    label: "RECEIVED",
    render: (row) => (
      <span className="text-green-600">₹ {row.received}</span>
    ),
  },

  {
    key: "balance",
    label: "BALANCE",
    render: (row) => (
      <span className={row.balance > 0 ? "text-red-500" : "text-green-600"}>
        ₹ {row.balance}
      </span>
    ),
  },
];