import type { AccountGroup } from "../../types/creationTable";
import type { Column } from "../../components/Billing/CreationTable";

export const accountGroupColumns: Column<AccountGroup>[] = [
  {
    key: "name",
    label: "ACCOUNT GROUP NAME",
  },

  {
    key: "parent",
    label: "PARENT GROUP",
  },

  {
    key: "primary",
    label: "PRIMARY GROUP",
    render: (row) => {
      const color =
        row.primary === "Balance Sheet"
          ? "bg-orange-100 text-orange-600"
          : "bg-green-100 text-green-600";

      return (
        <span className={`px-2 py-1 rounded text-xs ${color}`}>
          {row.primary}
        </span>
      );
    },
  },
];