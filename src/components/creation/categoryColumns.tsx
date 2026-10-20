import type { Column } from "../Billing/NormalTable";
import type { Category } from "../../types/creationTable";

export const categoryColumns: Column<Category>[] = [
  {
    key: "name",
    label: "CATEGORY NAME",
    render: (row) => (
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded bg-gray-200 flex items-center justify-center">
          📦
        </div>
        <span className="font-medium">{row.name}</span>
      </div>
    ),
  },

  {
    key: "parent_category",
    label: "PARENT CATEGORY",
    render: (row) => (
      <span className="bg-blue-100 text-blue-600 px-2 py-1 rounded text-xs">
        {row.parent_category || "--"}
      </span>
    ),
  },
];
