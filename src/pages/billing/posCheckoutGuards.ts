// Payment may only open for a cart that has at least one billable line.
export function hasPayableItems(cart: Array<{ qty?: unknown }> | null | undefined): boolean {
  return (cart ?? []).some((item) => Number(item?.qty ?? 0) > 0);
}
