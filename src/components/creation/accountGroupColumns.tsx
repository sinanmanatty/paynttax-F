import type { AccountGroup } from "../../types/creationTable";
import type { Column } from "../Billing/NormalTable";

const typeColors: Record<string, string> = {
  ASSET: "bg-blue-100 text-blue-600",
  LIABILITIES: "bg-orange-100 text-orange-600",
  INCOME: "bg-green-100 text-green-600",
  EXPENSE: "bg-red-100 text-red-600",
};

export const accountGroupColumns: Column<AccountGroup>[] = [
  {
    key: "name",
    label: "ACCOUNT GROUP NAME",
    render: (row) => (
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded bg-blue-100 flex items-center justify-center text-xs font-bold text-blue-600">
          {row.name.slice(0, 1)}
        </div>
        <span className="font-medium">{row.name}</span>
      </div>
    ),
  },
  {
    key: "account_type",
    label: "ACCOUNT TYPE",
    render: (row) => (
      <span
        className={`px-2 py-1 rounded text-xs ${typeColors[row.account_type] ?? "bg-gray-100 text-gray-600"}`}
      >
        {row.account_type}
      </span>
    ),
  },
  { key: "parent", label: "PARENT GROUP" },
];
