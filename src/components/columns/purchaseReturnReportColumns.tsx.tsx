import type { Column } from "../Billing/NormalTable";
import type { PurchaseReturnReportRow } from "../../types/reportsPageType";

export const purchaseReturnReportColumns: Column<PurchaseReturnReportRow>[] = [
  { key: "purchaseReturnNo", label: "PURCHASE RETURN NO" },
  { key: "purchaseReturnDate", label: "PURCHASE RETURN DATE" },
  { key: "createdTime", label: "CREATED TIME" },
  { key: "invoiceNo", label: "INVOICE NO" },
  { key: "invoiceDate", label: "INVOICE DATE" },
  { key: "supplierName", label: "SUPPLIER NAME" },
  { key: "stockLocation", label: "STOCK LOCATION" },
  { key: "payMode", label: "PAY MODE" },
  { key: "netValue", label: "NET VALUE" },
  { key: "taxAmount", label: "TAX AMOUNT" },
  { key: "netAmount", label: "NET AMOUNT" },
];
