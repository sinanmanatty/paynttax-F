import type { Column } from "../Billing/NormalTable";
import type { Product } from "../../types/creationTable";
import { formatMoney } from "../../utils/currency";

export const productColumns: Column<Product>[] = [
  {
    key: "name",
    label: "PRODUCT",
    render: (row) => (
      <div className="flex items-center gap-3">
        {row.image_url ? (
          <img
            src={row.image_url}
            alt={row.name}
            className="w-8 h-8 rounded object-cover border"
          />
        ) : (
          <div className="w-8 h-8 rounded bg-blue-100 flex items-center justify-center text-sm font-bold text-blue-600">
            {row.name.charAt(0).toUpperCase()}
          </div>
        )}
        <div>
          <p className="font-medium">{row.name}</p>
          {row.local_name && (
            <p className="text-xs text-gray-400">{row.local_name}</p>
          )}
        </div>
      </div>
    ),
  },
  {
    key: "base_unit_name",
    label: "BASE UNIT",
    render: (row) => row.base_unit_name ? <span>{row.base_unit_name}</span> :
      row.base_unit_status === "reconciliation_pending" ?
        <span className="text-xs text-amber-700">Reconciliation pending</span> :
        <span className="text-xs text-gray-400">Not set</span>,
  },
  {
    key: "code",
    label: "CODE",
    render: (row) =>
      row.code ? (
        <span className="font-mono text-xs bg-gray-100 px-2 py-0.5 rounded">
          {row.code}
        </span>
      ) : (
        <span className="text-gray-300 text-xs">—</span>
      ),
  },
  {
    key: "barcode",
    label: "BARCODE",
    render: (row) =>
      row.barcode ? (
        <span className="font-mono text-xs bg-gray-100 px-2 py-0.5 rounded">
          {row.barcode}
        </span>
      ) : (
        <span className="text-gray-300 text-xs">—</span>
      ),
  },
  {
    key: "category_name",
    label: "CATEGORY",
    render: (row) =>
      row.category_name ? (
        <span className="text-gray-700">{row.category_name}</span>
      ) : (
        <span className="text-gray-300 text-xs">—</span>
      ),
  },
  {
    key: "barcode_source",
    label: "SOURCE",
    render: (row) =>
      row.barcode_source ? (
        <span className="text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded">
          {row.barcode_source}
        </span>
      ) : (
        <span className="text-gray-300 text-xs">—</span>
      ),
  },
  {
    key: "item_type",
    label: "TYPE",
    render: (row) => {
      const labels: Record<string, string> = {
        product: "Product",
        raw_material: "Raw Material",
        service: "Service",
      };
      const label = labels[row.item_type] ?? row.item_type;
      return (
        <span className="bg-purple-100 text-purple-600 px-2 py-1 rounded text-xs uppercase">
          {label}
        </span>
      );
    },
  },
  {
    key: "purchase_cost",
    label: "LANDING COST",
    render: (row) => (
      <span className="text-gray-700">{formatMoney(row.purchase_cost)}</span>
    ),
  },
  {
    key: "selling_price_exc_tax",
    label: "SELLING PRICE",
    render: (row) => (
      <span className="font-medium text-[#0146AD]">
        {formatMoney(row.selling_price_exc_tax)}
      </span>
    ),
  },
  {
    key: "is_non_inventory",
    label: "INVENTORY",
    render: (row) =>
      row.is_non_inventory ? (
        <span className="bg-orange-100 text-orange-600 px-2 py-1 rounded text-xs">
          Non-Inventory
        </span>
      ) : (
        <span className="bg-green-100 text-green-600 px-2 py-1 rounded text-xs">
          Inventory
        </span>
      ),
  },
];
