import type { Column } from "../Billing/NormalTable";
import type { Bank } from "../../types/creationTable";

export const bankColumns: Column<Bank>[] = [
  {
    key: "name",
    label: "BANK NAME",
    render: (row) => (
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded bg-blue-100 flex items-center justify-center">
          🏦
        </div>
        <span className="font-medium">{row.name}</span>
      </div>
    ),
  },
  {
    key: "account_number",
    label: "ACCOUNT NUMBER",
  },
  {
    key: "branch_name",
    label: "BRANCH NAME",
  },
  {
    key: "is_primary",
    label: "PRIMARY",
    render: (row) =>
      row.is_primary ? (
        <span className="bg-green-100 text-green-600 px-2 py-1 rounded text-xs">
          Primary
        </span>
      ) : (
        <span className="text-gray-300 text-xs">—</span>
      ),
  },
  {
    key: "is_default",
    label: "INVOICE DEFAULT",
    render: (row) =>
      row.is_default ? (
        <span className="bg-blue-100 text-blue-600 px-2 py-1 rounded text-xs">
          Default
        </span>
      ) : (
        <span className="text-gray-300 text-xs">—</span>
      ),
  },
];
