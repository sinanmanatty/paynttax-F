import type { Column } from "../Billing/NormalTable";
import type { Supplier } from "../../types/creationTable";

export const supplierColumns = (isAdmin: boolean): Column<Supplier>[] => {
  const columns: Column<Supplier>[] = [
    {
      key: "ledger_name",
      label: "SUPPLIER NAME",
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-xs font-medium">
            {row.ledger_name?.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <p>{row.ledger_name}</p>
            <p className="text-[10px] text-gray-400">
              {row.is_customer || row.is_auto_created ? "Supplier & Customer" : "Supplier"}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "ledger_code",
      label: "LEDGER CODE",
    },
    {
      key: "address",
      label: "ADDRESS & CONTACT",
      render: (row) => (
        <>
          <p>{row.address || "-"}</p>
          <p className="text-[10px] text-gray-400">
            {row.phone_number || row.phone || row.mobile || "-"}
          </p>
        </>
      ),
    },
    {
      key: "account_group",
      label: "GROUP NAME",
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
