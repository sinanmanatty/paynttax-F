import type { StockRow } from "../../types/reportsPageType";
import type { Column } from "../Billing/NormalTable";

const toNumber = (value: unknown) => Number(value ?? 0) || 0;
const formatAmount = (value: unknown) =>
  toNumber(value).toLocaleString("en-IN", {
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
    render: (row) => `INR ${formatAmount(row.sellingPrice)}`,
  },
  { key: "vat", label: "VAT %" },
  {
    key: "cost",
    label: "COST",
    render: (row) => `INR ${formatAmount(row.cost)}`,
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
    render: (row) => `INR ${formatAmount(row.stock * row.cost)}`,
    renderTotal: (total) => `INR ${formatAmount(total)}`,
  },
];
