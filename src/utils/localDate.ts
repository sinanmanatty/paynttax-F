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
