import type { Column } from "../Billing/NormalTable";

export const taxReportColumns: Column<any>[] = [
  { key: "date", label: "DATE" },
  { key: "docNo", label: "DOCUMENT NO" },
  { key: "party", label: "PARTY NAME" },
  { key: "docType", label: "TYPE" },
  { key: "taxableAmount", label: "TAXABLE VALUE" },
  { key: "taxPercent", label: "TAX %" },
  { key: "outputTax", label: "OUTPUT TAX" },
  { key: "inputTax", label: "INPUT TAX" },
  { key: "netTax", label: "NET TAX" },
  { key: "netAmount", label: "NET AMOUNT" },
];
