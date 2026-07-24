import type { Column } from "../Billing/NormalTable";

export const taxReportColumns: Column<any>[] = [
  { key: "date", label: "DATE" },
  { key: "docNo", label: "DOCUMENT NO" },
  { key: "party", label: "PARTY NAME" },
  { key: "docType", label: "TYPE" },
  { key: "taxableAmount", label: "TAXABLE VALUE" },
  { key: "taxPercent", label: "TAX %" },
  { key: "taxAmount", label: "TAX AMOUNT" },
  { key: "netAmount", label: "NET AMOUNT" },
];
