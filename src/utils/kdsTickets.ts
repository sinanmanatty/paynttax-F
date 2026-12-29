// Kitchen screen ticket rules, kept free of React.

type Ticket = {
  kot_date: string;
  is_held?: boolean;
  table_name?: string | null;
  order_type_name?: string | null;
  order_mode?: string | null;
};

export type OrderModeStyle = { label: string; className: string };

// The label is always shown with the color, and red, amber and green stay reserved for lateness and progress.
const MODE_STYLES: Record<string, OrderModeStyle> = {
  dinein: { label: "Dine-in", className: "bg-blue-700" },
  takeaway: { label: "Takeaway", className: "bg-purple-700" },
  delivery: { label: "Delivery", className: "bg-cyan-700" },
  online: { label: "Online", className: "bg-pink-700" },
};

const modeKey = (value?: string | null) => (value ?? "").toLowerCase().replace(/[^a-z]/g, "");

/** The order type of a ticket. A ticket without one but with a table is dine-in (waiter screen). */
export function orderModeStyle(t: Ticket): OrderModeStyle {
  const known = MODE_STYLES[modeKey(t.order_mode)] ?? MODE_STYLES[modeKey(t.order_type_name)];
  if (known) return known;
  if (t.table_name) return MODE_STYLES.dinein;
  return { label: t.order_type_name || "Order", className: "bg-neutral-600" };
}

const OLD_TICKET_MS = 12 * 60 * 60 * 1000;

/** Left over from an earlier shift. A held ticket was parked on purpose, so it stays on the screen. */
export const isOldTicket = (t: Ticket, now: number) =>
  !t.is_held && now - new Date(t.kot_date).getTime() > OLD_TICKET_MS;

type Place = { table_name?: string | null; order_type_name?: string | null; order_meta_json?: { token_number?: string | null } | null };

/** "Table T1" or "Token TA-1": the word tells a table from a takeaway token, whatever the shop calls its tables. */
export function placeLabel(t: Place): string {
  if (t.table_name) return /^table\b/i.test(t.table_name) ? t.table_name : `Table ${t.table_name}`;
  const token = t.order_meta_json?.token_number;
  return token ? `Token ${token}` : "";
}

/** Heading of a ticket in a list: the table for dine-in, otherwise the order type with its token. */
export const ticketLabel = (t: Place): string =>
  t.table_name ? placeLabel(t) : [t.order_type_name, placeLabel(t)].filter(Boolean).join(" \u00b7 ") || "\u2014";

export const ORDER_FILTERS = ["Dine-in", "Takeaway", "Delivery", "Online"] as const;
export type OrderFilter = "all" | (typeof ORDER_FILTERS)[number];

export const matchesOrderFilter = (t: Ticket, filter: OrderFilter): boolean =>
  filter === "all" || orderModeStyle(t).label === filter;

export type TicketStage = "pending" | "cooking" | "ready" | "held";

/** Where a ticket stands. Its dishes can be at different stages: the furthest one decides. On hold it counts only as held. */
export function ticketStage(t: { is_held?: boolean; items?: { line_status: string }[] | null }): TicketStage {
  if (t.is_held) return "held";
  const items = t.items ?? [];
  if (items.some((i) => i.line_status === "completed")) return "ready";
  return items.some((i) => i.line_status === "in_progress") ? "cooking" : "pending";
}

type Flagged = {
  order_meta_json?: { priority?: string | null; allergy?: string | null } | null;
  narration?: string | null;
  items?: { specification?: string | null }[];
};
export type TicketFlags = { priority: "rush" | "priority" | null; allergy: string | null };

/**
 * Badges of a ticket. A note that says "allergy" / "allergic" raises the allergy badge as well: a waiter who typed it
 * into the dish note instead of the allergy field must still be seen by the kitchen.
 */
export function ticketFlags(t: Flagged): TicketFlags {
  const wanted = t.order_meta_json?.priority;
  const priority = wanted === "rush" || wanted === "priority" ? wanted : null;
  const typed = (t.order_meta_json?.allergy ?? "").trim();
  const noted = [t.narration, ...(t.items ?? []).map((i) => i.specification)].find((n) => /allerg/i.test(n ?? ""));
  return { priority, allergy: typed || (noted ?? "").trim() || null };
}

const PRIORITY_ORDER = { rush: 0, priority: 1 } as const;
/** Rush first, then priority, then the rest; oldest first inside each, as the server sends them. */
export const byPriority = <T extends Flagged>(tickets: T[]): T[] => {
  const rank = (t: T) => {
    const { priority } = ticketFlags(t);
    return priority ? PRIORITY_ORDER[priority] : 2;
  };
  return tickets.map((t, i) => ({ t, i })).sort((a, b) => rank(a.t) - rank(b.t) || a.i - b.i).map(({ t }) => t);
};
