// Distinct-SKU portion model (Quarter/Half/Full), 2026-09-03. Each portion
// is a fully normal Product row (own price, own stock) -- these helpers
// just collapse sibling rows sharing `variant_group_key` into one virtual
// "group" for the POS/KOT product grid, so the frontend never hardcodes a
// parent-child mapping. Grouping key is purely UI metadata; nothing in the
// cart/KOT/invoice pipeline needs to know a product belongs to a group --
// once picked, a variant is billed/KOT'd exactly like any other product.

export interface VariantGroup<T = any> {
  isGroup: true;
  groupKey: string;
  displayName: string;
  // Lowest price across variants -- used for the "From ₹x" tile price.
  fromPrice: number;
  variants: T[];
}

const priceOf = (p: any): number =>
  Number(p.price ?? p.selling_price_exc_tax ?? p.rate ?? 0) || 0;

const sortOrderOf = (p: any): number =>
  p.variant_sort_order === null || p.variant_sort_order === undefined
    ? 0
    : Number(p.variant_sort_order);

/**
 * Splits a flat product list into ungrouped singles + VariantGroup entries.
 * Products with no variant_group_key pass through unchanged. Products
 * sharing a variant_group_key are collapsed into one VariantGroup, ordered
 * by variant_sort_order (falls back to product id). The group's display
 * name comes from whichever sibling has is_base_variant=true (fallback:
 * first variant) -- admins should name that row the clean dish name (e.g.
 * "Chicken Biryani"), since the other siblings' `name` never surfaces on
 * the collapsed tile, only their `variant_label` in the size picker.
 */
export function groupProductsByVariant<T extends { id: number | string }>(
  products: T[],
): Array<T | VariantGroup<T>> {
  const singles: Array<T | VariantGroup<T>> = [];
  const byKey = new Map<string, T[]>();
  const keyOrder: string[] = [];

  for (const p of products as any[]) {
    const key = p?.variant_group_key;
    if (!key) {
      singles.push(p);
      continue;
    }
    if (!byKey.has(key)) {
      byKey.set(key, []);
      keyOrder.push(key);
    }
    byKey.get(key)!.push(p);
  }

  const groups: VariantGroup<T>[] = keyOrder.map((key) => {
    const variants = byKey
      .get(key)!
      .slice()
      .sort((a: any, b: any) => {
        const diff = sortOrderOf(a) - sortOrderOf(b);
        if (diff !== 0) return diff;
        return Number(a.id) - Number(b.id);
      });
    const base = (variants as any[]).find((v) => v.is_base_variant) ?? variants[0];
    const displayName = base?.name || base?.product_name || "Item";
    const fromPrice = Math.min(...variants.map((v) => priceOf(v)));
    return { isGroup: true, groupKey: key, displayName, fromPrice, variants };
  });

  return [...singles, ...groups];
}

export function isVariantGroup<T>(item: T | VariantGroup<T>): item is VariantGroup<T> {
  return Boolean((item as any)?.isGroup);
}
