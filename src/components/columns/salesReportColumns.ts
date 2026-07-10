import type { Column } from "../Billing/NormalTable";
import type { SalesReportRow } from "../../types/reportsPageType";

export const salesReportColumns: Column<SalesReportRow>[] = [
  { key: "salesNo", label: "SALES NO" },
  { key: "salesDate", label: "SALES DATE" },
  { key: "invoiceNo", label: "INVOICE NO" },
  { key: "invoiceDate", label: "INVOICE DATE" },
  { key: "customerName", label: "CUSTOMER NAME" },
  { key: "payMode", label: "PAY MODE" },
  { key: "netValue", label: "NET VALUE" },
  { key: "taxAmount", label: "TAX AMOUNT" },
  { key: "netAmount", label: "NET AMOUNT" },
];
