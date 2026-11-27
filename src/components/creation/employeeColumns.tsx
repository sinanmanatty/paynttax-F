import type { Column } from "../Billing/NormalTable";
import type { Employee } from "../../types/creationTable";

export const employeeColumns: Column<Employee>[] = [
  {
    key: "name",
    label: "EMPLOYEE NAME",
    render: (row) => (
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-xs font-semibold">
          {row.name.slice(0, 2).toUpperCase()}
        </div>
        <div>
          <p className="font-medium">{row.name}</p>
          <p className="text-[10px] text-gray-400">{row.email}</p>
        </div>
      </div>
    ),
  },

  {
    key: "address",
    label: "ADDRESS",
  },

  {
    key: "mobile",
    label: "MOBILE",
  },

  {
    key: "email",
    label: "EMAIL",
  },

  {
    key: "status",
    label: "STATUS",
    render: (row) => (
      <span
        className={
          row.status === "Inactive"
            ? "bg-red-100 text-red-600 px-2 py-1 rounded text-xs"
            : "bg-green-100 text-green-600 px-2 py-1 rounded text-xs"
        }
      >
        {row.status || "Active"}
      </span>
    ),
  },
];
