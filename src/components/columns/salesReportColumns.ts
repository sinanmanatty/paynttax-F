import type { Column } from "../Billing/NormalTable";
import type { SalesReportRow } from "../../types/reportsPageType";

export const salesReportColumns: Column<SalesReportRow>[] = [
  { key: "invoiceNo", label: "INVOICE NO" },
  { key: "invoiceDate", label: "INVOICE DATE" },
  { key: "createdTime", label: "CREATED TIME" },
  { key: "customerName", label: "CUSTOMER NAME" },
  { key: "stockLocation", label: "STOCK LOCATION" },
  { key: "areaName", label: "AREA NAME" },
  { key: "payMode", label: "PAY MODE" },
  { key: "paymentStatus", label: "PAYMENT STATUS" },
  { key: "netValue", label: "NET VALUE" },
  { key: "taxAmount", label: "TAX AMOUNT" },
  { key: "netAmount", label: "NET AMOUNT" },
];
