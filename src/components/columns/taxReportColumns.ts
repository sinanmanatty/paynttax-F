import type { Column } from "../Billing/NormalTable";

export const taxReportColumns: Column<any>[] = [
  { key: "date", label: "DATE" },
  { key: "invoiceNo", label: "INVOICE NO" },
  { key: "partyName", label: "PARTY NAME" },
  { key: "type", label: "TYPE" },
  { key: "taxableValue", label: "TAXABLE VALUE" },
  { key: "taxPercent", label: "TAX %" },
  { key: "taxAmount", label: "TAX AMOUNT" },
  { key: "netAmount", label: "NET AMOUNT" },
];
