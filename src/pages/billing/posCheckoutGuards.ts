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

// Stock figure for a POS item. null means the stock report could not be loaded (not yet, 403,
// offline): unknown, which must never be shown or enforced as 0.
export function posStockFor(stockByProductId: Map<number, number> | null, productId: unknown): number | null {
  return stockByProductId === null ? null : stockByProductId.get(Number(productId)) ?? 0;
}

// Only a known figure blocks a sale here; with unknown stock the server's posting check decides.
export function isKnownOutOfStock(stock: unknown): boolean {
  return stock !== null && !(Number(stock) > 0);
}

// Why the Pay button cannot open the payment page yet (toast text, and whether the employee picker
// should open), or null when payment may start. Order matters: employee first, then an empty cart,
// then a serial/IMEI line without its exact units chosen. The backend stays authoritative on stock.
export function getPaymentBlock(
  cart: Array<{ qty?: unknown; name?: string; product_name?: string; tracking_mode?: unknown; unit_ids?: unknown }>,
  hasEmployee: boolean,
): { message: string; openEmployee?: boolean } | null {
  if (!hasEmployee) return { message: "Please select an employee", openEmployee: true };
  if (!hasPayableItems(cart)) return { message: "Add at least one item before payment." };
  const incomplete = cart.find((item) => {
    const mode = String(item.tracking_mode || "quantity").toLowerCase();
    if (mode !== "serial" && mode !== "imei") return false;
    return (
      !Array.isArray(item.unit_ids) ||
      item.unit_ids.length === 0 ||
      item.unit_ids.length !== item.qty
    );
  });
  if (incomplete) {
    return {
      message: `${incomplete.name || incomplete.product_name || "Item"}: select the exact unit(s) before checkout.`,
    };
  }
  return null;
}
