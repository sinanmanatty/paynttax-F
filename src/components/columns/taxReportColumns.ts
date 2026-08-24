import type { Column } from "../Billing/NormalTable";
import { formatMoney } from "../../utils/currency";

const money = (val: unknown) => formatMoney(val);
const percent = (val: unknown) => (Number(val) || 0).toFixed(2);

// Shared base columns reused by both the Input Tax Report and Output Tax
// Report pages — keeps the two reports visually and structurally in sync.
const baseTaxReportColumns: Column<any>[] = [
  { key: "date", label: "DATE" },
  { key: "docNo", label: "DOCUMENT NO" },
  { key: "party", label: "PARTY NAME" },
  { key: "docType", label: "TYPE" },
  {
    key: "taxableAmount",
    label: "TAXABLE VALUE",
    render: (row) => money(row.taxableAmount),
    renderTotal: (total) => money(total),
  },
  {
    key: "taxPercent",
    label: "TAX %",
    render: (row) => percent(row.taxPercent),
  },
];

const netAmountColumn: Column<any> = {
  key: "netAmount",
  label: "NET AMOUNT",
  render: (row) => money(row.netAmount),
  renderTotal: (total) => money(total),
};

// Output Tax Report: tax charged on sales (Sale / Sale Return docs).
export const outputTaxReportColumns: Column<any>[] = [
  ...baseTaxReportColumns,
  {
    key: "outputTax",
    label: "OUTPUT TAX",
    render: (row) => money(row.outputTax),
    renderTotal: (total) => money(total),
  },
  netAmountColumn,
];

// Input Tax Report: tax paid on purchases (Purchase / Purchase Return docs).
export const inputTaxReportColumns: Column<any>[] = [
  ...baseTaxReportColumns,
  {
    key: "inputTax",
    label: "INPUT TAX",
    render: (row) => money(row.inputTax),
    renderTotal: (total) => money(total),
  },
  netAmountColumn,
];
