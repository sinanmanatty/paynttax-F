export function hasPermission(permissions: string[] | undefined, permission?: string) {
  if (!permission) return true;
  const available = permissions ?? [];
  const aliases: Record<string, string[]> = {
    SERVICE_INVOICE: ["BILLING"],
    SERVICE_REPORT: ["REPORT", "SALES_REPORT"],
    CHEQUE_REPORT: ["REPORT"],
    CHEQUE_REGISTER_REPORT: ["REPORT", "CHEQUE_REPORT"],
    PDC_REPORT: ["REPORT", "CHEQUE_REPORT"],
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
