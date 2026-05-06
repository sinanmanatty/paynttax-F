import type { StockRow } from "../../types/reportsPageType";
import type { Column } from "../Billing/NormalTable";


export const stockColumns: Column<StockRow>[] = [
  { key: "itemName", label: "ITEM NAME" },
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
      <span className="text-green-600 font-medium">
        {row.stock} Nos
      </span>
    ),
  },

  {
    key: "stockValue",
    label: "STOCK VALUE",
    render: (row) => (row.stock * row.cost).toFixed(2),
  },
];