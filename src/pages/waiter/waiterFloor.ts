// What the waiter screens read from GET /kot/floor-state, and the order details a waiter can add to a round.
import type { ActiveKot } from "../../components/POS/TableGridPicker";
import { kotsForTable } from "../../components/POS/TableGridPicker";
import type { KotRefire } from "../../utils/kotRefire";

export type FloorItem = {
  id: number;
  product_id: number | null;
  product_name: string;
  qty: number;
  billed_qty?: number;
  unit: string;
  line_status: string;
  specification?: string | null;
  kitchen_id?: number | null;
  requires_kitchen?: boolean;
  parent_line_id?: number | null;
};

export type FloorKot = Omit<ActiveKot, "items" | "order_meta_json"> & {
  order_meta_json?: (NonNullable<ActiveKot["order_meta_json"]> & { priority?: string | null; allergy?: string | null }) | null;
  kot_no: string;
  table_name: string | null;
  order_mode: string | null;
  order_type_name?: string | null;
  pos_order_id: number | null;
  narration: string | null;
  customer_name?: string | null;
  items: FloorItem[];
  refires: KotRefire[];
};

export type TakeawayOrder = { key: string; token: string | null; label: string; rounds: FloorKot[]; ready: number; total: number };

const cooked = (k: FloorKot) => k.items.filter((i) => i.requires_kitchen !== false && i.line_status !== "cancelled");

/** Open takeaway orders, one per token, oldest first. */
export function takeawayOrders(kots: FloorKot[]): TakeawayOrder[] {
  const groups = new Map<string, FloorKot[]>();
  for (const k of kots) {
    if (k.table_id != null || k.order_mode !== "Takeaway" || k.billing_state === "fully_billed") continue;
    const token = k.order_meta_json?.token_number;
    const key = token ? `${token}@${new Date(k.kot_date ?? 0).toDateString()}` : `kot-${k.id}`;
    groups.set(key, [...(groups.get(key) ?? []), k]);
  }
  return [...groups].map(([key, rounds]) => {
    const lines = rounds.flatMap(cooked);
    const token = rounds[0].order_meta_json?.token_number ?? null;
    return {
      key, rounds, token,
      label: [token ?? rounds[0].kot_no, rounds[0].customer_name].filter(Boolean).join(" · "),
      ready: lines.filter((i) => i.line_status === "completed").length,
      total: lines.length,
    };
  });
}

/** The running rounds of the order on screen: those of its table, or of its takeaway token. */
export function roundsOnScreen(kots: FloorKot[], place: { tableId?: number; takeawayKey?: string }): FloorKot[] {
  if (place.tableId) return kotsForTable(kots as ActiveKot[], place.tableId) as FloorKot[];
  if (place.takeawayKey) return takeawayOrders(kots).find((o) => o.key === place.takeawayKey)?.rounds ?? [];
  return [];
}

export type OrderDetails = {
  covers: number | null;
  note: string;
  allergy: string;
  priority: "" | "rush" | "priority";
  customerName: string;
};

export const NO_DETAILS: OrderDetails = { covers: null, note: "", allergy: "", priority: "", customerName: "" };

/** The KOT fields of those details. `token` only for takeaway, guests only for a table. */
export function detailsPayload(d: OrderDetails, place: { takeaway: boolean; token?: string | null }): Record<string, unknown> {
  const meta = {
    ...(place.takeaway ? { token_number: place.token || undefined } : { cover_count: d.covers ?? undefined }),
    priority: d.priority || undefined,
    allergy: d.allergy.trim() || undefined,
  };
  return {
    narration: d.note.trim() || undefined,
    customer_name: (place.takeaway && d.customerName.trim()) || undefined,
    order_meta_json: Object.values(meta).some((v) => v !== undefined) ? meta : undefined,
  };
}

/** A line that can still be voided: not cancelled and not on a bill. The server decides about cooked dishes. */
export const isVoidable = (i: FloorItem): boolean => i.line_status !== "cancelled" && !(Number(i.billed_qty) > 0);
