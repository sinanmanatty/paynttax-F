import type { Column } from "../Billing/NormalTable";
import type { Ledger } from "../../types/creationTable";

export const ledgerColumns = (isAdmin: boolean): Column<Ledger>[] => {
  const columns: Column<Ledger>[] = [
    {
      key: "ledger_name",
      label: "LEDGER NAME",
      render: (row) => (
        <div className="flex items-center gap-3">
          <div>
            <span className="font-medium">{row.ledger_name}</span>
            <p className="text-[10px] text-gray-400">
              {row.is_customer && row.is_supplier
                ? "Customer & Supplier"
                : row.is_customer
                  ? "Customer"
                  : row.is_supplier
                    ? "Supplier"
                    : "General Ledger"}
            </p>
          </div>
        </div>
      ),
    },

    { key: "ledger_code", label: "LEDGER CODE" },

    {
      key: "account_group",
      label: "ACCOUNT GROUP",
      render: (row) => (
        <span className="bg-gray-200 px-2 py-1 rounded text-xs">
          {row.account_group || "-"}
        </span>
      ),
    },

    {
      key: "opening_balance",
      label: "OPENING BALANCE",
      render: (row) => (
        <span>
          {row.opening_balance ?? 0}{" "}
          {row.opening_type ? `(${row.opening_type})` : ""}
        </span>
      ),
    },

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
