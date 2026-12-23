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
