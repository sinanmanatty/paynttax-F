import type { Column } from "../Billing/NormalTable";
import type { Unit } from "../../types/creationTable";

export const unitColumns: Column<Unit>[] = [
  {
    key: "name",
    label: "UNIT NAME",
    render: (row) => (
      <div className="flex items-center gap-2">
        <div className="w-2 h-2 rounded-full bg-gray-400"></div>
        <span className="font-medium">{row.name}</span>
      </div>
    ),
  },

  {
    key: "short_name",
    label: "SHORT NAME",
  },

  {
    key: "parent_unit",
    label: "PARENT CATEGORY",
  },

  {
    key: "conversion",
    label: "CONVERSION",
    render: (row) => (
      <span className="bg-gray-100 px-2 py-1 rounded text-xs">
        {row.conversion}
      </span>
    ),
  },

  {
    key: "category",
    label: "UNIT CATEGORY",
    render: (row) => {
      const color =
        row.category === "VOLUME"
          ? "bg-blue-100 text-blue-600"
          : row.category === "AREA"
            ? "bg-orange-100 text-orange-600"
            : "bg-green-100 text-green-600";

      return (
        <span className={`px-2 py-1 rounded text-xs ${color}`}>
          {row.category}
        </span>
      );
    },
  },
];
