import type { Column } from "../Billing/NormalTable";
import type { OfferCampaignProduct } from "../../types/creationTable";
import { numberLocale } from "../../utils/currency";
import { moneyDigits } from "../../utils/money";

const money = (value?: number | null) =>
  (value ?? 0).toLocaleString(numberLocale(), moneyDigits());

// Column order/labels match the frozen design spec exactly: "Normal Rate |
// Offer % | Offer Rate | Max Qty/Customer" -- Product is prepended purely
// to identify the row, same as Tax Component's own "COMPONENT NAME" first
// column (taxComponentColumns.tsx).
export const offerCampaignProductColumns = (): Column<OfferCampaignProduct>[] => [
  {
    key: "product_name",
    label: "PRODUCT",
    render: (row) => (
      <div className="flex items-center gap-2">
        <span className="font-medium">{row.product_name}</span>
        {row.is_override && (
          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
            Override
          </span>
        )}
      </div>
    ),
  },
  {
    key: "normal_rate",
    label: "NORMAL RATE",
    render: (row) => money(row.normal_rate),
  },
  {
    key: "offer_percent",
    label: "OFFER %",
    render: (row) => `${row.offer_percent ?? 0}%`,
  },
  {
    key: "offer_rate",
    label: "OFFER RATE",
    render: (row) => money(row.offer_rate),
  },
  {
    key: "max_qty_per_customer",
    label: "MAX QTY/CUSTOMER",
    render: (row) => (row.max_qty_per_customer == null ? "Unlimited" : row.max_qty_per_customer),
  },
];
