import type { Column } from "../Billing/NormalTable";
import type { Department } from "../../types/creationTable";

export const departmentColumns: Column<Department>[] = [
  {
    key: "name",
    label: "DEPARTMENT NAME",
    render: (row) => (
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded bg-blue-100 flex items-center justify-center">
          🏢
        </div>
        <span className="font-medium">{row.name}</span>
      </div>
    ),
  },
  { key: "code", label: "CODE" },
  { key: "description", label: "DESCRIPTION" },
  {
    key: "createdDate",
    label: "CREATED DATE",
    render: (row) => (
      <span>{new Date(row.createdDate).toLocaleDateString()}</span>
    ),
  },
];
