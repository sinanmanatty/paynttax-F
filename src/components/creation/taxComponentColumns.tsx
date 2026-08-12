import type { Column } from "../Billing/NormalTable";
import type { TaxComponent } from "../../types/creationTable";

export const taxComponentColumns = (isAdmin: boolean): Column<TaxComponent>[] => {
  const columns: Column<TaxComponent>[] = [
    {
      key: "component_name",
      label: "COMPONENT NAME",
      render: (row) => (
        <div>
          <span className="font-medium">{row.component_name}</span>
          <p className="text-[10px] text-gray-400">{row.component_code || "-"}</p>
        </div>
      ),
    },
    { key: "component_code", label: "CODE" },
    {
      key: "purchase_rate",
      label: "PURCHASE RATE",
      render: (row) => (
        <span>
          {row.purchase_rate ?? row.rate ?? 0}
          {row.calculation_type === "percentage" ? "%" : ""}
        </span>
      ),
    },
    {
      key: "sales_rate",
      label: "SALES RATE",
      render: (row) => (
        <span>
          {row.sales_rate ?? row.rate ?? 0}
          {row.calculation_type === "percentage" ? "%" : ""}
        </span>
      ),
    },
    {
      key: "input_ledger_name",
      label: "INPUT LEDGER",
      render: (row) => row.input_ledger_name || row.ledger_name || "-",
    },
    {
      key: "output_ledger_name",
      label: "OUTPUT LEDGER",
      render: (row) => row.output_ledger_name || row.ledger_name || "-",
    },
    { key: "priority", label: "PRIORITY" },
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
