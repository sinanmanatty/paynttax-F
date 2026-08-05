import type { Column } from "../Billing/NormalTable";
import type { TaxModel } from "../../types/creationTable";

export const taxModelColumns = (isAdmin: boolean): Column<TaxModel>[] => {
  const columns: Column<TaxModel>[] = [
    {
      key: "name",
      label: "TAX MODEL NAME",
      render: (row) => <span className="font-medium">{row.name}</span>,
    },
    { key: "code", label: "CODE" },
    { key: "description", label: "DESCRIPTION" },
    {
      key: "status",
      label: "STATUS",
      render: (row) => (
        <span
          className={`px-2 py-1 rounded text-xs font-medium ${
            row.status === "Active"
              ? "bg-green-100 text-green-700"
              : "bg-red-100 text-red-700"
          }`}
        >
          {row.status}
        </span>
      ),
    },
  ];

  if (isAdmin) {
    columns.push({
      key: "created_by",
      label: "CREATED BY",
      render: (row) => (
        <>
          <p>{row.created_by}</p>
          <p className="text-[10px] text-gray-400">{row.created_by_role}</p>
        </>
      ),
    });
  }

  return columns;
};
