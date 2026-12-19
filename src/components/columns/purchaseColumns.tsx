import type { Column } from "../Billing/NormalTable";
import { CreditCard } from "lucide-react";
import { currencyCode, formatMoney } from "../../utils/currency";

export type PurchaseRow = {
  id: number;
  invoice: string;
  supplier: string;
  date: string;
  total: string;
  vat: string;
  // Header-level discount and rounding/adjustment: grand = total + vat - discount + adjustment.
  // Exposed so the footer visibly reconciles (a lone adjustment used to look like an unexplained difference).
  discount: string;
  adjustment: string;
  grand: string;
  status: string;
  canEdit?: boolean;

  info?: { label: string; value: string }[];
  details?: any[];
  // Full source record this row was built from — needed by the Print
  // action to build an accurate print snapshot (percentages, raw amounts,
  // supplier phone, etc.) instead of re-parsing the formatted display
  // strings above. See the purchase report mapper.
  _raw?: any;
};

export function buildPurchaseColumns(
  taxLabel = "VAT",
  currency = currencyCode(),
): Column<PurchaseRow>[] {
  return [
    {
      key: "invoice",
      label: "INVOICE NO",
      // Plain text, not styled as a link: there is no per-row detail route
      // to navigate to (the row's own expand chevron already opens the
      // Purchase Info/Details panel), and a blue "looks clickable" span that
      // does nothing on click was a confirmed QA bug.
      render: (row) => (
        <span className="font-medium text-slate-700">{row.invoice}</span>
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
      renderTotal: (total) => `${currency} ${formatMoney(total)}`,
    },

    {
      key: "vat",
      label: taxLabel,
      align: "right",
      renderTotal: (total) => `${currency} ${formatMoney(total)}`,
    },

    {
      key: "discount",
      label: "DISCOUNT",
      align: "right",
      renderTotal: (total) => `${currency} ${formatMoney(total)}`,
    },

    {
      key: "adjustment",
      label: "ADJUSTMENT",
      align: "right",
      renderTotal: (total) => `${currency} ${formatMoney(total)}`,
    },

    {
      key: "grand",
      label: "GRAND TOTAL",
      align: "right",
      render: (row) => <span className="font-semibold">{row.grand}</span>,
      renderTotal: (total) => (
        <span className="font-semibold">{currency} {formatMoney(total)}</span>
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
}

export const purchaseColumns: Column<PurchaseRow>[] = buildPurchaseColumns("VAT", currencyCode());
