import type { Column } from "../Billing/NormalTable";
import { formatMoney } from "../../utils/currency";
import { historicalTaxRateDisplay, type TaxReportRow } from "../reports/taxReportPresentation";

const money = (val: unknown) => formatMoney(val);

// Shared base columns reused by both the Input Tax Report and Output Tax
// Report pages — keeps the two reports visually and structurally in sync.
const baseTaxReportColumns: Column<TaxReportRow>[] = [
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
    key: "taxRateDisplay",
    label: "TAX %",
    render: (row) => historicalTaxRateDisplay(row),
  },
];

const netAmountColumn: Column<TaxReportRow> = {
  key: "netAmount",
  label: "NET AMOUNT",
  render: (row) => money(row.netAmount),
  renderTotal: (total) => money(total),
};

// Output Tax Report: tax charged on sales (Sale / Sale Return docs).
export const outputTaxReportColumns: Column<TaxReportRow>[] = [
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
export const inputTaxReportColumns: Column<TaxReportRow>[] = [
  ...baseTaxReportColumns,
  {
    key: "inputTax",
    label: "INPUT TAX",
    render: (row) => money(row.inputTax),
    renderTotal: (total) => money(total),
  },
  netAmountColumn,
];
