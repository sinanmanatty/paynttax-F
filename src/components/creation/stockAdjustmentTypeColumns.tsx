import type { Column } from "../Billing/NormalTable";

export type StockAdjustmentTypeRow = {
  id: number;
  name: string;
  effect: "in" | "out";
};

export const stockAdjustmentTypeColumns: Column<StockAdjustmentTypeRow>[] = [
  {
    key: "name",
    label: "STOCK ADJUSTMENT TYPE NAME",
    render: (row) => <span className="font-medium">{row.name}</span>,
  },
  {
    key: "effect",
    label: "STOCK EFFECT",
    render: (row) => (
      <span
        className={`rounded px-2 py-0.5 text-xs font-semibold ${
          row.effect === "in" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
        }`}
      >
        {row.effect === "in" ? "Stock In" : "Stock Out"}
      </span>
    ),
  },
];
