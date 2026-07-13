import type { Column } from "../Billing/NormalTable";
import type { Counter } from "../../types/creationTable";

export const counterColumns: Column<Counter>[] = [
  {
    key: "name",
    label: "COUNTER NAME",
    render: (row) => (
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded bg-blue-100 flex items-center justify-center">
          🏁
        </div>
        <span className="font-medium">{row.name}</span>
      </div>
    ),
  },
  { key: "local_name", label: "LOCAL NAME" },
  { key: "display_order", label: "DISPLAY ORDER" },
  {
    key: "createdDate",
    label: "CREATED DATE",
    render: (row) => (
      <span>{new Date(row.createdDate).toLocaleDateString()}</span>
    ),
  },
];
