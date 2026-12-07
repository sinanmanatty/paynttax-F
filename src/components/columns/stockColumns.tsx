import type { StockRow } from "../../types/reportsPageType";
import { getTenantTaxProfile } from "../../utils/taxLabels";
import type { Column } from "../Billing/NormalTable";
import { currencyCode, numberLocale } from "../../utils/currency";

const toNumber = (value: unknown) => Number(value ?? 0) || 0;
const formatAmount = (value: unknown) =>
  toNumber(value).toLocaleString(numberLocale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const stockColumns: Column<StockRow>[] = [
  {
    key: "itemName",
    label: "ITEM NAME",
    render: (row) => (
      <span className={Number(row.stock ?? 0) <= 0 ? "font-medium text-red-600" : ""}>
        {row.itemName}
      </span>
    ),
  },
  { key: "itemCode", label: "ITEM CODE" },
  { key: "barCode", label: "BAR CODE" },
  { key: "category", label: "CATEGORY" },
  {
    key: "sellingPrice",
    label: "SELLING PRICE",
    render: (row) => `${currencyCode()} ${formatAmount(row.sellingPrice)}`,
  },
  // Country-aware (GST % / VAT % / Tax %), resolved at render time.
  { key: "vat", get label() { return getTenantTaxProfile().taxRateLabel.toUpperCase(); } },
  {
    key: "cost",
    label: "COST",
    render: (row) => `${currencyCode()} ${formatAmount(row.cost)}`,
  },

  {
    key: "stock",
    label: "STOCK",
    render: (row) => {
      // Backend sends "" (falls back to "Nos" below) for a product with no
      // Unit Master assigned -- "-" is defended against too in case a
      // stale/legacy row still carries the old placeholder value.
      const unit = row.unit && row.unit !== "-" ? row.unit : "Nos";
      return (
        <span className={Number(row.stock ?? 0) <= 0 ? "text-red-600 font-medium" : "text-green-600 font-medium"}>
          {row.stock} {unit}
        </span>
      );
    },
  },

  {
    key: "stockValue",
    label: "STOCK VALUE",
    render: (row) => `${currencyCode()} ${formatAmount(row.stock * row.cost)}`,
    renderTotal: (total) => `${currencyCode()} ${formatAmount(total)}`,
  },
];
