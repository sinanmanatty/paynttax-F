import type { Column } from "../Billing/NormalTable";

export const supplierLedgerColumns: Column<any>[] = [
  { key: "name", label: "SUPPLIER NAME" },

  {
    key: "totalPurchase",
    label: "TOTAL PURCHASE",
    render: (row) => `₹ ${row.totalPurchase}`,
  },

  {
    key: "paid",
    label: "PAID",
    render: (row) => (
      <span className="text-green-600">₹ {row.paid}</span>
    ),
  },

  {
    key: "balance",
    label: "BALANCE",
    render: (row) => (
      <span className={row.balance > 0 ? "text-orange-500" : "text-green-600"}>
        ₹ {row.balance}
      </span>
    ),
  },
];