// Tax Master reference for a POS line (Task: BILLING-02 tax integrity). The product's default sales
// tax id is sent ONLY while the line still carries that Tax Master's own rate, so the backend applies
// the authoritative rate (same rule as the Sales Invoice page). A line whose tax % was changed from the
// master rate is a manual tax and is sent as before (no tax_id). KOT-sourced bills keep their frozen
// KOT rates: the backend never re-rates them.
export function posLineTaxId(
  item: { default_sales_tax_id?: unknown; default_sales_tax_rate?: unknown; tax_pct?: unknown } | null | undefined,
  hasKotContext: boolean,
): number | undefined {
  if (hasKotContext || !item) return undefined;
  const id = Number(item.default_sales_tax_id);
  if (!Number.isInteger(id) || id <= 0) return undefined;
  if (item.default_sales_tax_rate == null || item.default_sales_tax_rate === "") return undefined;
  const master = Number(item.default_sales_tax_rate);
  const line = Number(item.tax_pct ?? 0);
  return Number.isFinite(master) && Number.isFinite(line) && Math.abs(master - line) < 0.0001 ? id : undefined;
}

// Payment may only open for a cart that has at least one billable line.
export function hasPayableItems(cart: Array<{ qty?: unknown }> | null | undefined): boolean {
  return (cart ?? []).some((item) => Number(item?.qty ?? 0) > 0);
}
