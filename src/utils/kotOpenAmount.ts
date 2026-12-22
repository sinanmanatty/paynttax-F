// A KOT carries three money views (all computed by the backend on read):
//   grand_total            -- HISTORICAL amount frozen when the round was sent
//   active_grand_total     -- non-cancelled lines at full qty
//   unbilled_grand_total   -- active lines minus the qty already invoiced
// Table cards / the Active Orders panel / transfer previews show what is
// still OPEN on the table, i.e. the unbilled amount. Falls back to the
// historical total only for a response from an older backend.
type KotItemLike = { line_status?: string | null; qty?: number | string | null };

// True only when the item list IS loaded (non-empty array) and holds no active
// quantity: every line is cancelled (kitchen cancel or direct-service void) or
// has zero qty. Missing / not-an-array / empty item data is "unknown", never
// proof that the KOT is dead -- those KOTs keep their previous open/closed
// verdict. Display-side only: nothing is written to the KOT.
export function kotHasNoActiveItems(k: { items?: unknown }): boolean {
  const items = k.items;
  if (!Array.isArray(items) || items.length === 0) return false;
  return !(items as KotItemLike[]).some(
    // A line with no qty field is unknown data, not a zero-qty line.
    (i) => (i?.line_status ?? "pending") !== "cancelled" && (i?.qty == null || Number(i.qty) > 0),
  );
}

export function kotOpenAmount(k: {
  grand_total?: number | null;
  unbilled_grand_total?: number | null;
  items?: unknown;
}): number {
  if (kotHasNoActiveItems(k)) return 0;
  const v = k.unbilled_grand_total ?? k.grand_total ?? 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

/** What an open order still has to pay: every kitchen round, plus the order's packaging / delivery charges.
 *  The server puts the same charge total on each round of the order, so it is added once. */
export function openOrderAmount(rounds: Array<Parameters<typeof kotOpenAmount>[0] & { order_charges_total?: number | null }>): number {
  const charges = Number(rounds[0]?.order_charges_total ?? 0) || 0;
  return rounds.reduce((sum, k) => sum + kotOpenAmount(k), 0) + charges;
}
