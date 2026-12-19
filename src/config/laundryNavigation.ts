// Frontend half of the LAUNDRY route gate (backend: common/categoryModules.py).
// ProtectedRoute calls isPathAllowedForCategory(); it returns true at once for
// every category except LAUNDRY, so no existing category changes.

const LAUNDRY_ALLOWED: Record<string, string[]> = {
  admin: [
    "/dashboard",
    "/laundry",
    "/profile",
    "/creation/customer",
    "/creation/branch",
    "/creation/users",
    "/creation/employee",
    "/creation/ledger",
    "/creation/account-groups",
    "/creation/bank",
    "/creation/payment-mode",
    "/creation/tax",
    "/report/service-report",
    "/accounting/receipt",
    "/accounting/payment",
    "/accounting/journal",
    "/accounting/contra",
    "/accounting/petty-cash",
    "/accounting/bank-reconciliation",
    "/report/output-tax-report",
    "/report/tax-summary-report",
    "/report/cheque-register",
    "/report/pdc-report",
    "/report/profit-loss-report",
    "/report/balance-sheet-report",
    "/report/trial-balance-report",
    "/report/ledger-report",
    "/report/receipt-report",
    "/report/payment-report",
    "/report/journal-report",
    "/report/contra-report",
    "/report/day-book",
    "/report/cash-book",
    "/report/bank-book",
    "/report/user-activity",
    "/report/audit-report",
    "/report/branch-report",
    "/settings/general",
    "/settings/dashboard-shortcuts",
    "/settings/print",
    "/settings/billing",
  ],
  user: ["/dashboard", "/laundry", "/profile"],
};

// Staff open Laundry pages only (backend: _LAUNDRY_USER_RULES), so apart from the
// LAUNDRY_ codes only these change anything for them: dashboard figures, taking
// money and paying it back.
const LAUNDRY_STAFF_EXTRA = ["DASHBOARD", "RECEIPT", "PAYMENT"];

/** The permissions worth offering to a staff user. Other categories: the same list. */
export function staffUsablePermissions(
  businessCategory: string | null | undefined,
  permissions: string[],
): string[] {
  if (businessCategory !== "LAUNDRY") return permissions;
  return permissions.filter((p) => p.startsWith("LAUNDRY_") || LAUNDRY_STAFF_EXTRA.includes(p));
}

export function isPathAllowedForCategory(
  businessCategory: string | null | undefined,
  role: string | null | undefined,
  pathname: string,
): boolean {
  if (businessCategory !== "LAUNDRY") return true;
  const allowed = LAUNDRY_ALLOWED[role || ""] ?? [];
  return allowed.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`) || pathname.startsWith(`${prefix}-`));
}
