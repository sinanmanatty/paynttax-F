// Dishes the kitchen marked sold out ("86"). They stay on the menu, greyed out; the server refuses them on a new KOT.
export type SoldOutItem = { product_id: number; product_name: string; since: string };

export const soldOutIds = (items: SoldOutItem[] | undefined): ReadonlySet<number> => new Set((items ?? []).map((i) => i.product_id));

/** The same list when nothing on it is sold out, so screens do not redraw for nothing. */
export function markSoldOut<T extends { id: number }>(products: T[], ids: ReadonlySet<number>): (T & { is_sold_out?: boolean })[] {
  return products.some((p) => ids.has(p.id)) ? products.map((p) => (ids.has(p.id) ? { ...p, is_sold_out: true } : p)) : products;
}

/** A combo cannot be sold without one of its dishes. Returns the missing dishes' names. */
export const comboSoldOut = (
  combo: { items?: { product_id: number; product_name?: string | null }[] | null }, ids: ReadonlySet<number>,
): string[] => (combo.items ?? []).filter((i) => ids.has(i.product_id)).map((i) => i.product_name || `Item #${i.product_id}`);
