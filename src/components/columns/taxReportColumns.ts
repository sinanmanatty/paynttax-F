import type { Column } from "../Billing/NormalTable";

// Shared base columns reused by both the Input Tax Report and Output Tax
// Report pages — keeps the two reports visually and structurally in sync.
const baseTaxReportColumns: Column<any>[] = [
  { key: "date", label: "DATE" },
  { key: "docNo", label: "DOCUMENT NO" },
  { key: "party", label: "PARTY NAME" },
  { key: "docType", label: "TYPE" },
  { key: "taxableAmount", label: "TAXABLE VALUE" },
  { key: "taxPercent", label: "TAX %" },
];

const netAmountColumn: Column<any> = { key: "netAmount", label: "NET AMOUNT" };

// Output Tax Report: tax charged on sales (Sale / Sale Return docs).
export const outputTaxReportColumns: Column<any>[] = [
  ...baseTaxReportColumns,
  { key: "outputTax", label: "OUTPUT TAX" },
  netAmountColumn,
];

// Input Tax Report: tax paid on purchases (Purchase / Purchase Return docs).
export const inputTaxReportColumns: Column<any>[] = [
  ...baseTaxReportColumns,
  { key: "inputTax", label: "INPUT TAX" },
  netAmountColumn,
];
