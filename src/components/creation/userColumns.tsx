// components/creation/userColumns.tsx

import type { Column } from "../Billing/NormalTable";

// Matches the permissive row shape UserPage.tsx uses for this table
// (real rows come from the API, not the creationTable.ts User type,
// which uses different field names and is unrelated to this table).
type UserRow = { id: number; [key: string]: any };

export const userColumns: Column<UserRow>[] = [
  {
    key: "username",
    label: "Username",
  },
  {
    key: "full_name",
    label: "Full Name",
  },
  {
    key: "email",
    label: "Email",
  },
  {
    key: "branch_name",
    label: "Branch",
  },
  {
    key: "status",
    label: "STATUS",
    render: (row) => (
      <span
        className={
          row.status === "Active"
            ? "bg-green-100 text-green-600 px-2 py-1 rounded text-xs"
            : "bg-red-100 text-red-600 px-2 py-1 rounded text-xs"
        }
      >
        {row.status}
      </span>
    ),
  },
];
