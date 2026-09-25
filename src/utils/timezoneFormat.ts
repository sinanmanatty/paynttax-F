import { getTenantTimezone } from "./tenant";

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
