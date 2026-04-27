import type { Column } from "../Billing/CreationTable";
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
];