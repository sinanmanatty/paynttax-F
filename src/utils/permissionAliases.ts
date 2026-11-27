export function hasPermission(permissions: string[] | undefined, permission?: string) {
  if (!permission) return false;
  const available = permissions ?? [];
  const aliases: Record<string, string[]> = {
    SERVICE_INVOICE: ["BILLING"],
    SERVICE_REPORT: ["REPORT", "SALES_REPORT"],
    CHEQUE_REPORT: ["REPORT"],
    CHEQUE_REGISTER_REPORT: ["REPORT", "CHEQUE_REPORT"],
    PDC_REPORT: ["REPORT", "CHEQUE_REPORT"],
    TRIAL_BALANCE_REPORT: ["REPORT", "FINAL_REPORT"],
    // Barcode Designer used to live under Settings > Print (gated by
    // SETTINGS). Keep existing admins/users who already have SETTINGS
    // from losing access now that it's a standalone page with its own
    // permission — they can be scoped down later via role edit.
    BARCODE: ["SETTINGS"],
    // KOT used to be nested under Billing and its sidebar.ts section was
    // (buggily) still gated on permission: "BILLING" after the 2026-08-31
    // split into its own top-level section with a real "KOT" permission
    // constant (see roleGroups.ts / permissions.ts). Admins who saved
    // their roles before that fix only have "BILLING" recorded, not
    // "KOT" -- this alias keeps their KOT menu visible without forcing a
    // re-save of every existing admin's roles.
    KOT: ["BILLING"],
    // Combined Units & Categories page remains available to users who had
    // either original permission. Tabs still enforce each permission.
    UNITS_CATEGORIES: ["CATEGORY", "UNIT"],
    OFFERS_COMBOS: ["OFFER", "BUNDLE"],
    VOUCHER_REGISTER: ["PAYMENT", "RECEIPT", "JOURNAL", "CREDIT_NOTE", "DEBIT_NOTE"],
  };
  return (
    available.includes("ALL") ||
    available.includes(permission) ||
    (aliases[permission] ?? []).some((alias) => available.includes(alias))
  );
}

/** Company admin, or staff holding `permission`: the API rule for master-data writes. */
export function canWrite(role: string | null | undefined, permissions: string[] | undefined, permission: string) {
  return role === "admin" || hasPermission(permissions, permission);
}

/** Mirrors the API rule for creating and editing employees. */
export function canManageEmployees(role: string | null | undefined, permissions: string[] | undefined) {
  return role === "admin" || hasPermission(permissions, "EMPLOYEE");
}

export function normalizePermissions(permissions: string[] | undefined) {
  return Array.from(new Set(permissions ?? []));
}
