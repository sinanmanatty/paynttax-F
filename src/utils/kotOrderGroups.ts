import { kotHasNoActiveItems } from "./kotOpenAmount";

/** A later kitchen round of the same order is a separate KOT. These helpers put them back together. */
type Round = {
  id: number;
  pos_order_id?: number | null;
  table_id?: number | null;
  order_type_id?: number | null;
  customer_id?: number | null;
  kot_date?: string | null;
  order_meta_json?: { token_number?: unknown } | null;
  is_cancelled?: boolean;
  billing_state?: string | null;
  merged_into_kot_id?: number | null;
  items?: unknown[];
};

function orderKey(k: Round): string {
  if (k.pos_order_id) return `order:${k.pos_order_id}`;
  if (k.table_id) return `table:${k.table_id}`;
  // Pre-V2 takeaway: the server token restarts daily and open KOTs of earlier days stay listed.
  const token = k.order_meta_json?.token_number;
  if (token) {
    const day = k.kot_date ? new Date(k.kot_date).toDateString() : "";
    return `token:${day}:${k.order_type_id ?? ""}:${String(token)}:${k.customer_id ?? ""}`;
  }
  return `kot:${k.id}`;
}

/** Groups KOTs by order. Groups keep the input order; rounds inside a group are oldest first. */
export function groupKotsByOrder<T extends Round>(kots: T[]): T[][] {
  const groups = new Map<string, T[]>();
  for (const k of kots) {
    const key = orderKey(k);
    const group = groups.get(key);
    if (group) group.push(k);
    else groups.set(key, [k]);
  }
  return [...groups.values()].map((g) => g.sort((a, b) => a.id - b.id));
}

/** Every still-open round of the order that KOT `id` belongs to, oldest first. */
export function roundsOfSameOrder<T extends Round>(kots: T[], id: number): T[] {
  const target = kots.find((k) => k.id === id);
  if (!target) return [];
  const key = orderKey(target);
  return kots
    .filter(
      (k) =>
        k.id === id ||
        (orderKey(k) === key &&
          !k.is_cancelled &&
          k.billing_state !== "fully_billed" &&
          k.merged_into_kot_id == null &&
          !kotHasNoActiveItems(k as never)),
    )
    .sort((a, b) => a.id - b.id);
}
