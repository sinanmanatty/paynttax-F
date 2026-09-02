export function hasPermission(permissions: string[] | undefined, permission?: string) {
  if (!permission) return false;
  const available = permissions ?? [];
  const aliases: Record<string, string[]> = {
    SERVICE_INVOICE: ["BILLING"],
    SERVICE_REPORT: ["REPORT", "SALES_REPORT"],
    CHEQUE_REPORT: ["REPORT"],
    CHEQUE_REGISTER_REPORT: ["REPORT", "CHEQUE_REPORT"],
    PDC_REPORT: ["REPORT", "CHEQUE_REPORT"],
    // Anyone already holding the blanket REPORT permission sees this new
    // report immediately -- matches backend _require_report_permission's
    // "REPORT" in permissions bypass, no manual role edit needed.
    RECIPE_CONSUMPTION_REPORT: ["REPORT"],
    // Barcode Designer used to live under Settings > Print (gated by
    // SETTINGS). Keep existing admins/users who already have SETTINGS
    // from losing access now that it's a standalone page with its own
    // permission — they can be scoped down later via role edit.
    BARCODE: ["SETTINGS"],
  };
  return (
    available.includes("ALL") ||
    available.includes(permission) ||
    (aliases[permission] ?? []).some((alias) => available.includes(alias))
  );
}

export function normalizePermissions(permissions: string[] | undefined) {
  return Array.from(new Set(permissions ?? []));
}
