// Label for a receipt's tax-total line, built only from the document itself:
// the tenant's tax name (GST / VAT / Tax, via getTaxProfile) and the line
// rates actually on the document. A percentage is shown only when every
// taxed line has the same rate; mixed rates or no tax show the name alone,
// so no overall percentage is ever invented.
import { getTaxProfile } from "./taxLabels";

type TaxLine = { tax?: number | string | null };

/** Exact text ThermalDesignerPage used to generate for the "vat-label"
 *  field of every new layout. It is a stale placeholder, not tenant data. */
export const LEGACY_THERMAL_TAX_PLACEHOLDER = "VAT (15%):";

/** Distinct positive line tax rates on the document, ascending. */
export function documentTaxRates(items?: readonly TaxLine[] | null): number[] {
  const rates = new Set<number>();
  for (const item of items ?? []) {
    const rate = Number(item?.tax);
    if (Number.isFinite(rate) && rate > 0) rates.add(Number(rate.toFixed(4)));
  }
  return [...rates].sort((a, b) => a - b);
}

export function taxSummaryLabel(data: {
  country?: string | null;
  items?: readonly TaxLine[] | null;
}): string {
  const name = getTaxProfile(data.country).taxLabel;
  const rates = documentTaxRates(data.items);
  return rates.length === 1 ? `${name} (${rates[0]}%):` : `${name}:`;
}

/** True only for the untouched generated placeholder; any user-edited text
 *  (different wording, spacing or rate) is left exactly as authored. */
export function isLegacyThermalTaxPlaceholder(element: {
  id?: string;
  label?: string;
  binding?: string;
}): boolean {
  return (
    element.id === "vat-label" &&
    !element.binding &&
    element.label === LEGACY_THERMAL_TAX_PLACEHOLDER
  );
}
