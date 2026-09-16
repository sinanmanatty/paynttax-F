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
  canEdit?: boolean;

  info?: { label: string; value: string }[];
  details?: any[];
};

export const purchaseColumns: Column<PurchaseRow>[] = [
  {
    key: "invoice",
    label: "INVOICE NO",
    render: (row) => (
      <span className="text-blue-600 font-medium">{row.invoice}</span>
    ),
  },

  {
    key: "date",
    label: "DATE & TIME",
    render: (row) => <span className="text-gray-500">{row.date}</span>,
  },

  {
    key: "supplier",
    label: "SUPPLIER",
    render: (row) => <span className="font-medium">{row.supplier}</span>,
  },

  {
    key: "method",
    label: "METHOD",
    align: "center",
    render: () => (
      <div className="flex justify-center">
        <CreditCard className="w-4 h-4 text-gray-500" />
      </div>
    ),
  },

  {
    key: "total",
    label: "TOTAL",
    align: "right",
    renderTotal: (total) => `INR ${total.toFixed(2)}`,
  },

  {
    key: "vat",
    label: "VAT",
    align: "right",
    renderTotal: (total) => `INR ${total.toFixed(2)}`,
  },

  {
    key: "grand",
    label: "GRAND TOTAL",
    align: "right",
    render: (row) => <span className="font-semibold">{row.grand}</span>,
    renderTotal: (total) => (
      <span className="font-semibold">INR {total.toFixed(2)}</span>
    ),
  },

  {
    key: "status",
    label: "STATUS",
    align: "center",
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
