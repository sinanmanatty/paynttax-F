// All-day dish summary for the KDS header: total quantity of each dish still
// owed by the kitchen across every open ticket ("12x Burger"). Standard KDS
// feature (Toast "All Day", Square KDS item counts).
//
// Counts only lines the kitchen still has to cook (pending / in_progress).
// Completed and cancelled lines are done; held tickets are paused so they are
// excluded, same as the header counters.

export type AllDayLine = {
  product_name: string;
  qty: number;
  unit?: string | null;
  line_status: string;
};

export type AllDayTicket = {
  is_held?: boolean;
  items?: AllDayLine[] | null;
};

export type AllDayRow = {
  name: string;
  unit: string;
  qty: number;
  preparing: number;
};

export function buildAllDaySummary(tickets: AllDayTicket[]): AllDayRow[] {
  const byKey = new Map<string, AllDayRow>();
  for (const t of tickets) {
    if (t.is_held) continue;
    for (const i of t.items ?? []) {
      if (i.line_status !== "pending" && i.line_status !== "in_progress") continue;
      const qty = Number(i.qty) || 0;
      if (qty <= 0) continue;
      const unit = (i.unit ?? "").trim();
      const key = `${i.product_name.trim().toLowerCase()}|${unit.toLowerCase()}`;
      const row = byKey.get(key) ?? { name: i.product_name.trim(), unit, qty: 0, preparing: 0 };
      row.qty += qty;
      if (i.line_status === "in_progress") row.preparing += qty;
      byKey.set(key, row);
    }
  }
  return [...byKey.values()].sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name));
}
