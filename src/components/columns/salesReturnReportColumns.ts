import type { Column } from "../Billing/NormalTable";
import type { SalesReturnRow } from "../../types/reportsPageType";

export const salesReturnReportColumns: Column<SalesReturnRow>[] = [
  { key: "salesReturnNo", label: "SALES RETURN NO" },
  { key: "salesReturnDate", label: "SALES RETURN DATE" },
  { key: "invoiceNo", label: "INVOICE NO" },
  { key: "invoiceDate", label: "INVOICE DATE" },
  { key: "customerName", label: "CUSTOMER NAME" },
  { key: "payMode", label: "PAY MODE" },
  { key: "netValue", label: "NET VALUE" },
  { key: "taxAmount", label: "TAX AMOUNT" },
  { key: "netAmount", label: "NET AMOUNT" },
];
