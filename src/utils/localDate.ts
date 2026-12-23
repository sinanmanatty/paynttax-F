// utils/localDate.ts
//
// Returns today's date (or a given Date) as "YYYY-MM-DD" in the browser's
// LOCAL timezone.
//
// Do NOT use `new Date().toISOString().split("T")[0]` for this — toISOString()
// converts to UTC first, so in timezones ahead of UTC (e.g. India, UTC+5:30)
// any date picked between local midnight and ~5:30am rolls back to
// "yesterday" once it hits the backend. That mismatch is what caused
// same-day purchases/invoices to disappear from date-filtered reports
// (e.g. today's Ledger Report) even though the record itself saved fine.
export function toLocalDateInput(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export const todayLocalDate = () => toLocalDateInput(new Date());

// A calendar date ("YYYY-MM-DD", e.g. a date input or an expiry date) as LOCAL midnight. `new Date("YYYY-MM-DD")`
// is UTC midnight, which is 05:30 local in India and the previous evening west of UTC. Any other string (a naive
// business timestamp, or one with an offset) is parsed as the browser would. Unparseable input -> null.
export function parseBusinessDate(value?: string | null): Date | null {
  if (!value) return null;
  const text = String(value);
  const calendar = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const date = calendar ? new Date(Number(calendar[1]), Number(calendar[2]) - 1, Number(calendar[3])) : new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

// Business dates (invoice_date, return_date, voucher_date, payment_date, ...) are stored in the COMPANY's own local
// time, but the API sends them with a "Z" as if they were UTC. Converting them to browser time adds the offset a
// second time: an India bill made at 18:31 would read 00:01 the next day. These two helpers read such a value as
// written. Do NOT use them for real UTC instants (created_at, updated_at, kot_date).

/** Calendar day "YYYY-MM-DD" of a business date, as stored. Any other text is returned unchanged; empty -> "". */
export function businessDay(value?: string | null): string {
  if (!value) return "";
  const text = String(value);
  return /^\d{4}-\d{2}-\d{2}(?=$|[T ])/.exec(text)?.[0] ?? text;
}

/** A business date with its stored clock time as a local Date (the zone marker is ignored). Unparseable -> null. */
export function parseStoredLocal(value?: string | null): Date | null {
  return parseBusinessDate(value && String(value).replace(/(?:Z|[+-]\d{2}:?\d{2})$/i, ""));
}

// Inclusive local-day range test for report filters: from 00:00 of `from` through the end of `to`. Empty bounds are
// open. A row whose date cannot be parsed stays visible (it is not silently dropped by a date filter).
export function isWithinLocalDateRange(value?: string | null, from?: string | null, to?: string | null): boolean {
  const date = parseBusinessDate(value);
  if (!date) return true;
  const start = parseBusinessDate(from);
  const end = parseBusinessDate(to);
  if (start && date < start) return false;
  if (end && date >= startOfNextLocalDay(end)) return false;
  return true;
}

// Local midnight as a real Date/instant, for callers that need to send a
// UTC-correct range boundary to a server-side date filter (as opposed to
// toLocalDateInput's date-only STRING, which is for display/comparison
// against another local-date string). Same UTC-offset reasoning as above:
// `date.toISOString()` on the returned Date is the correct UTC instant
// for "local midnight on this day", safe to send as a from_date/to_date
// bound to a naive-UTC-timestamp column.
export function startOfLocalDay(date: Date = new Date()): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function startOfNextLocalDay(date: Date = new Date()): Date {
  const d = startOfLocalDay(date);
  d.setDate(d.getDate() + 1);
  return d;
}

// Readable DD-MM-YYYY for display only (same shape as the POS sidebar date).
// A business date stored as a midnight value ("2026-09-18" or
// "2026-09-18T00:00:00Z") is a calendar date: shown as that day with no
// timezone shift. A real timestamp ("...T09:59:15.19Z") is shown as the
// browser-local day. Unparseable input is returned unchanged.
export function formatDisplayDate(value?: string | null): string {
  if (!value) return "";
  const text = String(value);
  const calendar = /^(\d{4})-(\d{2})-(\d{2})(?:T00:00(?::00(?:\.0+)?)?(?:Z|[+-]00:?00)?)?$/.exec(text);
  if (calendar) return `${calendar[3]}-${calendar[2]}-${calendar[1]}`;
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return text;
  const [y, m, d] = toLocalDateInput(date).split("-");
  return `${d}-${m}-${y}`;
}
