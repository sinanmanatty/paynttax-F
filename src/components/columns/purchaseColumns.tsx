import type { Column } from "../Billing/NormalTable";
import { CreditCard } from "lucide-react";

export type PurchaseRow = {
  id: number;
  invoice: string;
  supplier: string;
  date: string;
  total: string;
  vat: string;
  grand: string;
  status: string;

  info?: { label: string; value: string }[];
  details?: any[];
};

export const purchaseColumns: Column<PurchaseRow>[] = [
  {
    key: "invoice",
    label: "INVOICE NO",
    render: (row) => (
      <span className="text-blue-600 font-medium">
        {row.invoice}
      </span>
    ),
  },

  {
    key: "date",
    label: "DATE & TIME",
    render: (row) => (
      <span className="text-gray-500">
        {row.date}
      </span>
    ),
  },

  {
    key: "supplier",
    label: "SUPPLIER",
    render: (row) => (
      <span className="font-medium">{row.supplier}</span>
    ),
  },

  {
    key: "method",
    label: "METHOD",
    render: () => (
      <div className="flex justify-center">
        <CreditCard className="w-4 h-4 text-gray-500" />
      </div>
    ),
  },

  {
    key: "total",
    label: "TOTAL",
  },

  {
    key: "vat",
    label: "VAT",
  },

  {
    key: "grand",
    label: "GRAND TOTAL",
    render: (row) => (
      <span className="font-semibold">{row.grand}</span>
    ),
  },

  {
    key: "status",
    label: "STATUS",
    render: (row) => (
      <span
        className={
          row.status === "PAID"
            ? "px-2 py-1 rounded text-xs bg-green-100 text-green-600"
            : row.status === "PENDING"
              ? "px-2 py-1 rounded text-xs bg-orange-100 text-orange-600"
              : "px-2 py-1 rounded text-xs bg-gray-200 text-gray-600"
        }
      >
        {row.status}
      </span>
    ),
  },
];