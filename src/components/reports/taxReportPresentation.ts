import { roundNearest } from "../../utils/money";
export interface TaxReportRow {
  docType: string;
  type?: string;
  taxableAmount?: number;
  outputTax?: number;
  inputTax?: number;
  netAmount?: number;
  taxAmount?: number;
  taxRates?: number[];
  taxRateDisplay?: string;
  taxPercent?: number | null;
}

export function historicalTaxRateDisplay(row: TaxReportRow): string {
  if (row.taxRateDisplay) return row.taxRateDisplay;
  if (row.taxRates?.length) {
    return `${row.taxRates.length > 1 ? "Mixed: " : ""}${row.taxRates.map((rate) => `${rate}%`).join(", ")}`;
  }
  return row.taxPercent == null ? "Not recorded" : `${row.taxPercent}%`;
}

export function salesTaxReconciliation(rows: TaxReportRow[]) {
  let grossSalesTaxable = 0;
  let salesReturnTaxable = 0;
  let outputTaxOnSales = 0;
  let taxReversedOnReturns = 0;
  for (const row of rows) {
    if (row.docType === "Sale") {
      grossSalesTaxable += Number(row.taxableAmount) || 0;
      outputTaxOnSales += Number(row.outputTax ?? row.taxAmount) || 0;
    } else if (row.docType === "Sale Return") {
      // Returns are always DEDUCTED: take magnitudes so a payload that signs them either way is never added.
      salesReturnTaxable += Math.abs(Number(row.taxableAmount) || 0);
      taxReversedOnReturns += Math.abs(Number(row.outputTax ?? row.taxAmount) || 0);
    }
  }
  const currency = (value: number) => roundNearest(value + Number.EPSILON);
  return {
    grossSalesTaxable: currency(grossSalesTaxable),
    salesReturnTaxable: currency(salesReturnTaxable),
    netTaxable: currency(grossSalesTaxable - salesReturnTaxable),
    outputTaxOnSales: currency(outputTaxOnSales),
    taxReversedOnReturns: currency(taxReversedOnReturns),
    netOutputTax: currency(outputTaxOnSales - taxReversedOnReturns),
  };
}
