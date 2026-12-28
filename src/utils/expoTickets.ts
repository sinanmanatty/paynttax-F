// The pass: what the runner carries out together. All kitchen rounds of one order or table are one card.
import { groupKotsByOrder } from "./kotOrderGroups";
import type { KotRefire } from "./kotRefire";
import { ticketFlags, type TicketFlags } from "./kdsTickets";

export type ExpoItem = {
  id: number;
  product_name: string;
  qty: number;
  unit: string;
  specification: string | null;
  line_status: string;
  kitchen_id: number | null;
  kitchen_name: string | null;
  requires_kitchen: boolean;
  parent_line_id?: number | null;
};

export type ExpoKot = {
  id: number;
  kot_no: string;
  kot_date: string;
  table_id: number | null;
  table_name: string | null;
  order_type_id: number | null;
  order_type_name: string | null;
  order_mode?: string | null;
  order_meta_json?: { token_number?: string | null; priority?: string | null; allergy?: string | null } | null;
  narration: string | null;
  pos_order_id: number | null;
  items: ExpoItem[];
  refires: KotRefire[];
};

export type ExpoCard = {
  key: string;
  rounds: ExpoKot[];
  /** Station name -> its lines, in the order the dishes were rung in. Drinks and packaged items come last. */
  stations: { name: string; items: ExpoItem[] }[];
  refires: KotRefire[];
  readyCount: number;
  total: number;
  ready: boolean;
  since: string;
  flags: TicketFlags;
};

const NO_STATION = "Counter";

/** One card per order or table. Cards where everything is ready come first, then rush, then the oldest. */
export function expoCards(kots: ExpoKot[]): ExpoCard[] {
  const cards = groupKotsByOrder(kots).map((rounds): ExpoCard => {
    const items = rounds.flatMap((k) => k.items);
    const refires = rounds.flatMap((k) => (k.refires ?? []).filter((r) => r.status !== "cancelled"));
    const stations = new Map<string, ExpoItem[]>();
    for (const item of [...items.filter((i) => i.requires_kitchen), ...items.filter((i) => !i.requires_kitchen)]) {
      const name = item.requires_kitchen ? item.kitchen_name || "Kitchen" : NO_STATION;
      stations.set(name, [...(stations.get(name) ?? []), item]);
    }
    const readyCount = items.filter((i) => i.line_status === "completed").length + refires.filter((r) => r.status === "completed").length;
    const total = items.length + refires.length;
    const perRound = rounds.map(ticketFlags);
    return {
      key: rounds.map((k) => k.id).join("-"),
      rounds,
      stations: [...stations].map(([name, list]) => ({ name, items: list })),
      refires,
      readyCount,
      total,
      ready: readyCount === total,
      since: rounds[0].kot_date,
      flags: {
        priority: perRound.some((f) => f.priority === "rush") ? "rush" : perRound.some((f) => f.priority) ? "priority" : null,
        allergy: [...new Set(perRound.map((f) => f.allergy).filter(Boolean))].join("; ") || null,
      },
    };
  });
  const rank = (c: ExpoCard) => (c.ready ? 0 : c.flags.priority === "rush" ? 1 : c.flags.priority ? 2 : 3);
  return cards.sort((a, b) => rank(a) - rank(b) || a.since.localeCompare(b.since));
}
