import { Building2 } from "lucide-react";
import type { Column } from "../Billing/NormalTable";
import type { Bank } from "../../types/creationTable";

export const bankColumns: Column<Bank>[] = [
  {
    key: "name",
    label: "BANK NAME",
    render: (row) => (
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded bg-blue-100 text-[#0b74c4]">
          <Building2 size={16} />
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
        <span className="rounded bg-green-100 px-2 py-1 text-xs text-green-600">
          Primary
        </span>
      ) : (
        <span className="text-xs text-gray-300">-</span>
      ),
  },
  {
    key: "is_default",
    label: "INVOICE DEFAULT",
    render: (row) =>
      row.is_default ? (
        <span className="rounded bg-blue-100 px-2 py-1 text-xs text-blue-600">
          Default
        </span>
      ) : (
        <span className="text-xs text-gray-300">-</span>
      ),
  },
];
