// Browser cache of print settings, bound to one tenant.
//
// The backend print_settings row is the source of truth; this cache only
// lets a page reload paint the tenant's own settings before the fetch
// returns. It used to live under one unscoped key ("printSettings"), so a
// second tenant logging in on the same browser started from the previous
// tenant's template IDs and selections. Now:
//   - the key carries the tenant id, and only that tenant's key is read;
//   - the unscoped legacy key is deleted, never migrated (its owner cannot
//     be proven);
//   - logout / tenant switch clears the departing tenant's cache and the
//     print-designer drafts that may hold its template IDs.

export const LEGACY_PRINT_SETTINGS_KEY = "printSettings";

/** Per-browser print drafts / picks that can carry a tenant's template IDs. */
export const PRINT_TENANT_DRAFT_KEYS = [
  "dotMatrixTemplate",
  "dotMatrixDesignerTemplate",
  "thermalLayoutDesigner",
  "regularTemplateDesigner",
] as const;

const TENANT_ROLES = new Set(["admin", "user"]);

export function printSettingsCacheKey(tenantKey: string): string {
  return `printSettings:tenant:${tenantKey}`;
}

function safeStorage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

function readLoginUser(): Record<string, unknown> | null {
  try {
    const raw = safeStorage()?.getItem("user");
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Tenant the print settings belong to: the admin's own id, or a staff
 *  user's admin_id. Null when logged out or for platform roles
 *  (administrator / superAdmin), which have no tenant print settings. */
export function resolvePrintTenantKey(role: string | null | undefined): string | null {
  if (!role || !TENANT_ROLES.has(role)) return null;
  const user = readLoginUser();
  if (!user) return null;
  const id = role === "admin" ? user.id : user.admin_id;
  return typeof id === "number" || (typeof id === "string" && id.trim() !== "")
    ? String(id)
    : null;
}

export function readCachedPrintSettings<T extends object>(
  tenantKey: string | null,
): Partial<T> | null {
  if (!tenantKey) return null;
  try {
    const raw = safeStorage()?.getItem(printSettingsCacheKey(tenantKey));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Partial<T>) : null;
  } catch {
    return null;
  }
}

export function writeCachedPrintSettings(tenantKey: string | null, settings: unknown): void {
  if (!tenantKey) return;
  try {
    safeStorage()?.setItem(printSettingsCacheKey(tenantKey), JSON.stringify(settings));
  } catch {
    // Cache is best-effort; the backend stays authoritative.
  }
}

export function removeLegacyPrintSettings(): void {
  try {
    safeStorage()?.removeItem(LEGACY_PRINT_SETTINGS_KEY);
  } catch {
    // ignore
  }
}

/** Logout / tenant switch: drop the departing tenant's cache and drafts. */
export function clearPrintTenantCache(tenantKey: string | null): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    if (tenantKey) storage.removeItem(printSettingsCacheKey(tenantKey));
    storage.removeItem(LEGACY_PRINT_SETTINGS_KEY);
    for (const key of PRINT_TENANT_DRAFT_KEYS) storage.removeItem(key);
  } catch {
    // ignore
  }
}
