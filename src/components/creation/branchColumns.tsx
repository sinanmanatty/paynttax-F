import type { Column } from "../Billing/CreationTable";
import type { Branch } from "../../types/creationTable";

export const branchColumns: Column<Branch>[] = [
  { key: "name", label: "BRANCH NAME" },
  { key: "code", label: "BRANCH CODE" },
  { key: "location", label: "LOCATION" },
  { key: "contactPerson", label: "CONTACT PERSON" },
  { key: "phone", label: "PHONE" },

  {
    key: "status",
    label: "STATUS",
    render: (row) => (
      <span className="bg-green-100 text-green-600 px-2 py-1 rounded text-xs">
        {row.status}
      </span>
    ),
  },
];