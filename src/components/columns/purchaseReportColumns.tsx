import type { Column } from "../Billing/NormalTable";
import type { InventoryUnitSummary } from "../../services/inventory/inventoryUnitService";
import { currencyDecimals } from "../../utils/money";

export type PurchaseReportRow = {
  id: number;
  purchaseNo: string;
  purchaseDate: string;
  createdTime?: string;
  invoiceNo: string;
  invoiceDate: string;
  vendor: string;
  stockLocation?: string;
  payMode: string;
  purchaseType?: "Cash" | "Credit" | string;
  netValue: string;
  taxAmount: string;
  netAmount: string;
  canEdit?: boolean;
  has_inventory_units?: boolean;
  can_edit?: boolean;

  // ✅ ADD THIS
  info?: { label: string; value: string }[];
  details?: {
    siNo: string;
    itemName: string;
    quantity: string;
    freeQty: string;
    rateIncl: string;
    rateExcl: string;
    grossAmount: string;
    discount: string;
    netValue: string;
    tax: string;
    taxAmount: string;
    netAmount: string;
    inventoryUnits?: InventoryUnitSummary[];
  }[];
};

const formatReportMoney = (value: unknown) =>
  (Number(value ?? 0) || 0).toFixed(currencyDecimals());

export const purchaseReportColumns: Column<PurchaseReportRow>[] = [
  { key: "purchaseNo", label: "PURCHASE NO", sortable: true },
  {
    key: "purchaseDate",
    label: "PURCHASE DATE",
    sortable: true,
    render: (row) => <span className="whitespace-nowrap">{row.purchaseDate || "-"}</span>,
  },
  { key: "invoiceNo", label: "INVOICE NO", sortable: true },
  {
    key: "invoiceDate",
    label: "INVOICE DATE",
    sortable: true,
    render: (row) => <span className="whitespace-nowrap">{row.invoiceDate || "-"}</span>,
  },
  { key: "supplierName", label: "SUPPLIER NAME", sortable: true },
  { key: "payMode", label: "PAY MODE", sortable: true },
  {
    key: "purchaseType",
    label: "PURCHASE TYPE",
    sortable: true,
    render: (row) => (
      <span className={row.purchaseType === "Cash" ? "text-green-600 font-medium" : "text-amber-600 font-medium"}>
        {row.purchaseType || "-"}
      </span>
    ),
  },
  {
    key: "netValue",
    label: "NET VALUE",
    align: "right",
    sortable: true,
    render: (row) => formatReportMoney(row.netValue),
    renderTotal: (total) => formatReportMoney(total),
  },
  {
    key: "taxAmount",
    label: "TAX AMOUNT",
    align: "right",
    sortable: true,
    render: (row) => formatReportMoney(row.taxAmount),
    renderTotal: (total) => formatReportMoney(total),
  },
  {
    key: "netAmount",
    label: "NET AMOUNT",
    align: "right",
    sortable: true,
    render: (row) => (
      <span className="text-blue-600 font-medium">{formatReportMoney(row.netAmount)}</span>
    ),
    renderTotal: (total) => formatReportMoney(total),
  },
];
