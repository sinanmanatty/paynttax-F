import { formatMoney } from "../../utils/currency";
import { salesTaxReconciliation, type TaxReportRow } from "./taxReportPresentation";

export default function TaxReconciliationSummary({ rows }: { rows: TaxReportRow[] }) {
  const totals = salesTaxReconciliation(rows);
  const entries = [
    ["Gross Sales Taxable Amount", totals.grossSalesTaxable],
    ["Sales Return Taxable Amount", totals.salesReturnTaxable],
    ["Net Taxable Amount", totals.netTaxable],
    ["Output Tax on Sales", totals.outputTaxOnSales],
    ["Tax Reversed on Sales Returns", totals.taxReversedOnReturns],
    ["Net Output Tax", totals.netOutputTax],
  ] as const;
  return (
    <section aria-label="Sales tax reconciliation" className="rounded-lg border border-gray-200 bg-gray-50 p-4">
      <p className="mb-3 text-xs text-gray-600">
        Table taxable and net amounts retain gross activity. Reconciliation deducts posted sales returns from sales for the displayed rows.
      </p>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {entries.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-gray-600">{label}</dt>
            <dd className="text-sm font-semibold text-gray-900">{formatMoney(value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
