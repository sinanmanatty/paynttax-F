import type { Column } from "../Billing/NormalTable";
import type { Vehicle } from "../../types/creationTable";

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
  { key: "number", label: "VEHICLE NO" },
  { key: "driver", label: "DRIVER" },
  { key: "employee", label: "EMPLOYEE" },
  { key: "rto", label: "RTO" },
];
