// What a table card says about the guests at it, read from the table's open KOTs.
import type { ActiveKot } from "../components/POS/TableGridPicker";

type FloorKot = Pick<ActiveKot, "kot_date" | "bill_requested_at" | "order_meta_json">;

const time = (value?: string | null) => (value ? new Date(value).getTime() : 0);

/** The guest asked for the bill and has ordered nothing since: a later round means they stay. */
export function billRequested(kots: FloorKot[]): boolean {
  const asked = Math.max(0, ...kots.map((k) => time(k.bill_requested_at)));
  return asked > 0 && kots.every((k) => time(k.kot_date) <= asked);
}

/** Guests at the table: the newest round that has a number. */
export function coversOf(kots: FloorKot[]): number | null {
  for (const k of [...kots].sort((a, b) => time(b.kot_date) - time(a.kot_date))) {
    const covers = Number(k.order_meta_json?.cover_count);
    if (covers > 0) return covers;
  }
  return null;
}

/** "45m", "1h 20m": since the first open round. */
export function occupiedFor(kots: FloorKot[], now: number): string | null {
  const starts = kots.map((k) => time(k.kot_date)).filter((t) => t > 0);
  if (starts.length === 0) return null;
  const minutes = Math.max(0, Math.floor((now - Math.min(...starts)) / 60000));
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  return `${Math.floor(minutes / 1440)}d`;
}
