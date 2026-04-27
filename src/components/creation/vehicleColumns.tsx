import type { Vehicle } from "../../types/creationTable";
import type { Column } from "../Billing/CreationTable";

export const vehicleColumns: Column<Vehicle>[] = [
  {
    key: "name",
    label: "VEHICLE NAME",
    render: (row) => (
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded bg-blue-100 flex items-center justify-center">
          🚐
        </div>
        <span className="font-medium">{row.name}</span>
      </div>
    ),
  },

  { key: "plate", label: "PLATE NUMBER" },
  { key: "type", label: "VEHICLE TYPE" },
  { key: "driver", label: "DRIVER NAME" },

  {
    key: "status",
    label: "STATUS",
    render: (row) => {
      const color =
        row.status === "ACTIVE"
          ? "bg-green-100 text-green-600"
          : "bg-orange-100 text-orange-600";

      return (
        <span className={`px-2 py-1 rounded text-xs ${color}`}>
          {row.status}
        </span>
      );
    },
  },
];