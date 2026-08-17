import type { StockRow } from "../../types/reportsPageType";
import type { Column } from "../Billing/NormalTable";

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
  { key: "sellingPrice", label: "SELLING PRICE" },
  { key: "vat", label: "VAT %" },
  { key: "cost", label: "COST" },

  {
    key: "stock",
    label: "STOCK",
    render: (row) => (
      <span className={Number(row.stock ?? 0) <= 0 ? "text-red-600 font-medium" : "text-green-600 font-medium"}>
        {row.stock} {row.unit || "Nos"}
      </span>
    ),
  },

  {
    key: "stockValue",
    label: "STOCK VALUE",
    render: (row) => (row.stock * row.cost).toFixed(2),
  },
];
