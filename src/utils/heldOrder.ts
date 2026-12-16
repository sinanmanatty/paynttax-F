import type { CartLine, OrderMeta } from "../store/posOrderStore";

/** Hold keeps an UNSENT order. A line already sent to the kitchen (or an open KOT) would be duplicated on resume. */
export function holdBlockedReason(cart: Pick<CartLine, "sentToKot">[], orderMeta: Pick<OrderMeta, "activeKotIds">): string | null {
  if (cart.length === 0) return "Nothing to hold";
  if (orderMeta.activeKotIds.length > 0 || cart.some((l) => l.sentToKot)) {
    return "This order is already sent to the kitchen. Use Save or KOT instead of Hold.";
  }
  return null;
}

/** What the Held list shows: table / token / customer, else the first item names. */
export function heldLabel(cart: Pick<CartLine, "product_name" | "qty" | "isFeeLine">[], orderMeta: Pick<OrderMeta, "tableName" | "tokenNumber" | "customerName">): string {
  const who = [orderMeta.tableName, orderMeta.tokenNumber ? `Token ${orderMeta.tokenNumber}` : null, orderMeta.customerName].filter(Boolean).join(" · ");
  if (who) return who;
  const items = cart.filter((l) => !l.isFeeLine);
  const names = items.slice(0, 2).map((l) => l.product_name).join(", ");
  return items.length > 2 ? `${names} +${items.length - 2}` : names;
}

export function buildHeldBody(cart: CartLine[], orderMeta: OrderMeta, activeRole: string) {
  const items = cart.filter((l) => !l.isFeeLine);
  return {
    label: heldLabel(cart, orderMeta),
    item_count: items.length,
    payload: { cart, orderMeta: orderMeta as unknown as Record<string, unknown>, activeRole },
  };
}

/** Restored order: the saved meta laid over a blank one, so a field added after the hold still has its default. */
export function restoreHeld<T extends object>(blank: T, saved: Partial<T> | undefined): T {
  return { ...blank, ...(saved ?? {}) };
}
