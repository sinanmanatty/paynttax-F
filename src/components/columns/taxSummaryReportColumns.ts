import type { Column } from "../Billing/NormalTable";

export const taxSummaryReportColumns: Column<any>[] = [
  { key: "taxModelName", label: "TAX MODEL" },
  { key: "taxName", label: "TAX" },
  {
    key: "componentName",
    label: "COMPONENT",
    render: (row) => row.componentName || "-",
  },
  { key: "country", label: "COUNTRY" },
  { key: "purchaseAmount", label: "PURCHASE AMOUNT" },
  { key: "purchaseTax", label: "PURCHASE TAX" },
  { key: "salesAmount", label: "SALES AMOUNT" },
  { key: "salesTax", label: "SALES TAX" },
  { key: "netTax", label: "NET TAX" },
];
