import type { Column } from "../Billing/NormalTable";
import type { InventoryUnitSummary } from "../../services/inventory/inventoryUnitService";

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

export const purchaseReportColumns: Column<PurchaseReportRow>[] = [
  { key: "purchaseNo", label: "PURCHASE NO" },
  { key: "purchaseDate", label: "PURCHASE DATE" },
  { key: "invoiceNo", label: "INVOICE NO" },
  { key: "invoiceDate", label: "INVOICE DATE" },
  { key: "supplierName", label: "SUPPLIER NAME" },
  { key: "payMode", label: "PAY MODE" },
  {
    key: "purchaseType",
    label: "PURCHASE TYPE",
    render: (row) => (
      <span className={row.purchaseType === "Cash" ? "text-green-600 font-medium" : "text-amber-600 font-medium"}>
        {row.purchaseType || "-"}
      </span>
    ),
  },
  { key: "netValue", label: "NET VALUE" },
  { key: "taxAmount", label: "TAX AMOUNT" },
  {
    key: "netAmount",
    label: "NET AMOUNT",
    render: (row) => (
      <span className="text-blue-600 font-medium">{row.netAmount}</span>
    ),
  },
];
