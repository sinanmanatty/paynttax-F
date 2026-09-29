// Company (tenant) country/timezone of the logged-in admin, read from the
// login payload persisted under localStorage "user" (same source
// ProfileDrawer/print code use). Falls back to null so callers can choose.

function readUser(): Record<string, unknown> | null {
  try {
    const raw = localStorage.getItem("user");
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function getTenantCountry(): string | null {
  const c = readUser()?.country;
  return typeof c === "string" && c.trim() ? c : null;
}

/** IANA timezone name (e.g. "Asia/Kolkata") configured for the company. */
export function getTenantTimezone(): string | null {
  const tz = readUser()?.timezone;
  return typeof tz === "string" && tz.trim() ? tz : null;
}
