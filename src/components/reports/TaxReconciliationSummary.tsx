import { formatMoney } from "../../utils/currency";
import { getTaxProfile } from "../../utils/taxLabels";
import { getTenantCountry } from "../../utils/tenant";
import { salesTaxReconciliation, type TaxReportRow } from "./taxReportPresentation";

// Compact footer of the Output Tax Report: net of posted sales returns, from the same
// salesTaxReconciliation() the report already uses. Tax wording follows the tenant country (GST / VAT / Tax).
export default function TaxReconciliationSummary({ rows, country }: { rows: TaxReportRow[]; country?: string | null }) {
  const totals = salesTaxReconciliation(rows);
  const taxLabel = getTaxProfile(country ?? getTenantCountry()).taxLabel;
  const entries = [
    ["Net Taxable Sales", totals.netTaxable],
    [`Net Output ${taxLabel}`, totals.netOutputTax],
  ] as const;
  return (
    <section aria-label="Net sales tax summary" className="flex flex-wrap justify-end gap-x-8 gap-y-1 text-sm">
      {entries.map(([label, value]) => (
        <div key={label}>
          <span className="text-gray-600">{label}: </span>
          <span className="font-semibold text-gray-900">{formatMoney(value)}</span>
        </div>
      ))}
    </section>
  );
}
