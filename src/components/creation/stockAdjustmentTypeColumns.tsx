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
];
