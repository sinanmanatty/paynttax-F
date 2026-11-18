import { getTenantTimezone } from "./tenant";
import { todayLocalDate } from "./localDate";

/** The company's current business date as "YYYY-MM-DD" in the tenant timezone (browser-local if none is set). */
export function tenantToday(): string {
  const tz = getTenantTimezone();
  if (!tz) return todayLocalDate();
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  } catch {
    return todayLocalDate();
  }
}

/** Opening-balance date to send: only with a non-zero balance and a chosen date; calendar date, no timezone. */
export function openingBalanceDatePayload(f: { opening_balance?: unknown; opening_balance_date?: unknown } | null | undefined): string | undefined {
  const date = f?.opening_balance_date ? String(f.opening_balance_date).slice(0, 10) : "";
  return Number(f?.opening_balance || 0) !== 0 && date ? date : undefined;
}

// Presentation of stored TIMESTAMPS (created_at etc.) in the company's IANA
// timezone. Never use these for business DATE fields (invoice_date,
// cheque_date, ...) -- those are calendar dates with no timezone.
//
// The API serialises naive DB datetimes with a "Z" (see backend
// utils/datetimeUtils.to_iso_utc), but a value without any offset is still
// treated as UTC here so it can never be mis-read as browser-local time.

function parseUtc(value: string | number | Date | null | undefined): Date | null {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const text = String(value);
  const hasZone = /[zZ]$|[+-]\d{2}:?\d{2}$/.test(text);
  const isDateTime = /T\d{2}:\d{2}/.test(text);
  const d = new Date(isDateTime && !hasZone ? `${text}Z` : text);
  return Number.isNaN(d.getTime()) ? null : d;
}

function tzOption(): { timeZone?: string } {
  const tz = getTenantTimezone();
  return tz ? { timeZone: tz } : {};
}

export function formatTimeInTenantTz(value: string | number | Date | null | undefined): string {
  const d = parseUtc(value);
  if (!d) return "-";
  try {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", ...tzOption() });
  } catch {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
}

export function formatDateTimeInTenantTz(value: string | number | Date | null | undefined): string {
  const d = parseUtc(value);
  if (!d) return "-";
  try {
    return d.toLocaleString([], tzOption());
  } catch {
    return d.toLocaleString();
  }
}

/** Calendar day "YYYY-MM-DD" of an instant, in the tenant timezone (used to group activity by day). */
export function tenantDayKey(value: string | number | Date | null | undefined): string {
  const d = parseUtc(value);
  if (!d) return "";
  try {
    return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", ...tzOption() }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

/** Date part only (no time) of an instant, in the tenant timezone. */
export function formatDateInTenantTz(value: string | number | Date | null | undefined): string {
  const d = parseUtc(value);
  if (!d) return "-";
  try {
    return d.toLocaleDateString([], tzOption());
  } catch {
    return d.toLocaleDateString();
  }
}
