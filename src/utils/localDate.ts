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
