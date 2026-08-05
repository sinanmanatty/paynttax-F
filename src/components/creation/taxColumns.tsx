import type { Column } from "../Billing/NormalTable";
import type { Tax } from "../../types/creationTable";

export const taxColumns = (isAdmin: boolean): Column<Tax>[] => {
  const columns: Column<Tax>[] = [
    {
      key: "tax_name",
      label: "TAX NAME",
      render: (row) => (
        <div>
          <span className="font-medium">{row.tax_name}</span>
          <p className="text-[10px] text-gray-400">{row.tax_model_name || "-"}</p>
        </div>
      ),
    },
    { key: "tax_code", label: "TAX CODE" },
    {
      key: "purchase_rate",
      label: "PURCHASE RATE",
      render: (row) => (
        <span>
          {row.purchase_rate ?? 0}
          {row.calculation_type === "percentage" ? "%" : ""}
        </span>
      ),
    },
    {
      key: "sales_rate",
      label: "SALES RATE",
      render: (row) => (
        <span>
          {row.sales_rate ?? 0}
          {row.calculation_type === "percentage" ? "%" : ""}
        </span>
      ),
    },
    {
      key: "calculation_type",
      label: "TYPE",
      render: (row) => (
        <span className="bg-gray-200 px-2 py-1 rounded text-xs capitalize">
          {row.calculation_type}
        </span>
      ),
    },
    {
      key: "is_inclusive",
      label: "MODE",
      render: (row) => (row.is_inclusive ? "Inclusive" : "Exclusive"),
    },
    {
      key: "country",
      label: "COUNTRY / STATE",
      render: (row) => (
        <span>
          {row.country || "-"}
          {row.state ? ` / ${row.state}` : ""}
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
