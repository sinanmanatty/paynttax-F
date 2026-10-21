// Default order type for a FRESH order only. A resumed order (it already has
// sent KOTs) keeps its authoritative type -- including a legacy null -- and is
// never re-defaulted. No "first in list" fallback: silently picking Takeaway
// for a dine-in order would change billing mode and kitchen routing.
export function pickDefaultOrderType<T extends { order_mode?: string | null }>(args: {
  current: T | null | undefined;
  orderTypes: T[];
  activeRole: string;
  activeKotCount: number;
}): T | null {
  const { current, orderTypes, activeRole, activeKotCount } = args;
  if (current || activeKotCount > 0 || orderTypes.length === 0) return null;
  const wanted = activeRole === "RESTAURANT" ? "Dine In" : "Takeaway";
  const key = wanted.toLowerCase();
  return orderTypes.find((o) => (o.order_mode ?? "").trim().toLowerCase() === key) ?? null;
}
