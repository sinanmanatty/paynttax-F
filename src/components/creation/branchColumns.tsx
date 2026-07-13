import type { Column } from "../Billing/NormalTable";
import type { Branch } from "../../types/creationTable";

export const branchColumns: Column<Branch>[] = [
  {
    key: "name",
    label: "BRANCH NAME",
  },

  {
    key: "code",
    label: "BRANCH CODE",
  },

  {
    key: "city",
    label: "LOCATION",
    render: (row) => (
      <span>
        {row.city}
        {row.state ? `, ${row.state}` : ""}
      </span>
    ),
  },

  {
    key: "contact_person",
    label: "CONTACT PERSON",
  },

  {
    key: "phone",
    label: "PHONE",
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
