import type { Column } from "../Billing/NormalTable";
import type { StockLocation } from "../../types/creationTable";

export const stockLocationColumns: Column<StockLocation>[] = [
  {
    key: "name",
    label: "STOCK LOCATION NAME",
    render: (row) => (
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded bg-blue-100 flex items-center justify-center">
          🏬
        </div>
        <span className="font-medium">{row.name}</span>
      </div>
    ),
  },
  { key: "code", label: "CODE" },
  { key: "local_name", label: "LOCAL NAME" },
  { key: "location", label: "LOCATION" },
  { key: "category", label: "CATEGORY" },
];
