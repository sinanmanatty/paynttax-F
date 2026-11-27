import type { Column } from "../Billing/NormalTable";
import type { Customer } from "../../types/creationTable";

export const customerColumns = (isAdmin: boolean): Column<Customer>[] => {
  const columns: Column<Customer>[] = [
    {
      key: "ledger_name",
      label: "CUSTOMER NAME",
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-[10px] font-semibold">
            {(row.ledger_name ?? "").slice(0, 2).toUpperCase()}
          </div>

          <span>{row.ledger_name}</span>
        </div>
      ),
    },

    {
      key: "ledger_code",
      label: "LEDGER CODE",
    },

    {
      key: "address",
      label: "ADDRESS",
      render: (row) => (
        <span>
          {row.address || "-"}
          {row.country ? `, ${row.country}` : ""}
        </span>
      ),
    },

    {
      key: "account_group",
      label: "GROUP NAME",
    },

    {
      key: "phone_number",
      label: "PHONE",
      render: (row) => <span>{row.phone_number || row.phone || row.mobile || "-"}</span>,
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

  if (isAdmin) {
    columns.push({
      key: "created_by",
      label: "CREATED BY",
      render: (row) => row.created_by || "-",
    });
  }

  return columns;
};
