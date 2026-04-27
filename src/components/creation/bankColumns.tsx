import type { Column } from "../Billing/CreationTable";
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
    key: "account",
    label: "ACCOUNT NUMBER",
  },

  {
    key: "branch",
    label: "BRANCH NAME",
  },
];