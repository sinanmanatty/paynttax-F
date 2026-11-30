// ACC-06J: Purchase Order -> Purchase Invoice tax classification.
//
// A Purchase Order stores a tax RATE per line, not a Tax Master entry. The prefill endpoint resolves a Tax Master
// entry only when that is unambiguous; otherwise the line arrives with tax_id = null and a tax_resolution of
// "ambiguous" (several eligible Taxes share the rate), "unavailable" (no valid Tax at that rate) or
// "jurisdiction_undetermined" (company country / regime / state cannot be established). A line that carries VAT but
// no Tax would post its VAT to the legacy rate-bucket ledger, so the conversion cannot be saved until the user picks
// the Tax on that line. Pure helpers only -- nothing here changes a rate, an amount or a total.

export interface TaxMappableLine {
  product_name?: string | null;
  tax_id?: number | string | null;
  tax_pct?: number | string | null;
  tax_resolution?: string | null;
}

/** True when the line carries VAT but is not classified to a Tax Master entry. */
export function isUnmappedTaxLine(line: TaxMappableLine): boolean {
  return (Number(line.tax_pct) || 0) > 0 && !(Number(line.tax_id) > 0);
}

export function findUnmappedTaxLines<T extends TaxMappableLine>(lines: readonly T[]): T[] {
  return lines.filter(isUnmappedTaxLine);
}

/** Save-time message for a PO conversion that still has taxed lines without a Tax; null when all are classified. */
export function unmappedTaxSaveMessage(lines: readonly TaxMappableLine[], taxLabel = "VAT"): string | null {
  const unmapped = findUnmappedTaxLines(lines);
  if (unmapped.length === 0) return null;
  const first = unmapped[0];
  const name = first.product_name || "A line";
  const more = unmapped.length > 1 ? ` (and ${unmapped.length - 1} more)` : "";
  return `${name}${more}: ${Number(first.tax_pct)}% ${taxLabel} is not mapped to a Tax Master entry. Select the Tax on the line before saving.`;
}

/** Load-time notice for the lines the server could not classify; null when nothing needs the user's attention. */
export function unmappedTaxLoadMessage(prefillItems: readonly TaxMappableLine[], taxLabel = "VAT"): string | null {
  const unmapped = findUnmappedTaxLines(prefillItems);
  if (unmapped.length === 0) return null;
  const ambiguous = unmapped.filter((line) => line.tax_resolution === "ambiguous").length;
  const undetermined = unmapped.filter((line) => line.tax_resolution === "jurisdiction_undetermined").length;
  const reason =
    undetermined === unmapped.length
      ? "the tax regime / jurisdiction (country, supplier and branch state) could not be established"
      : ambiguous === unmapped.length
        ? "more than one Tax Master entry fits that rate"
        : "the Tax Master entry is ambiguous, missing or its jurisdiction is undetermined";
  return `${unmapped.length} line(s) carry ${taxLabel} without a Tax: ${reason}. Select the Tax on each line before saving.`;
}
