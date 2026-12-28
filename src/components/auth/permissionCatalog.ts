// components/auth/permissionCatalog.ts
//
// Single place that decides how the "Select Roles" drawers (Super Admin
// AdminForm + User UserForm + RolesSummary) NAME and GROUP permissions.
//
// Display only. It never changes which permission keys exist, which keys a
// business-category preset grants, or what is stored: stored values stay the
// backend keys (common/permissions.py). Groups and page names follow the
// sidebar (config/sidebar.ts) so what an operator ticks matches the menu
// users actually see.

// Old drawer group label -> sidebar menu name.
const GROUP_LABEL_RENAMES: Record<string, string> = {
  Billing: "Sales",
  Inventory: "Purchase",
  Accounts: "Accounting",
  Creation: "Inventory",
};

// Sidebar order. Unknown labels (e.g. "Other") sort last.
const GROUP_ORDER = [
  "Dashboard",
  "Sales",
  "Purchase",
  "Accounting",
  "Inventory",
  "KOT",
  "Report",
  "Settings",
];

// Umbrella / retired keys. They are not sidebar pages (sidebar menus show
// whenever a child page is allowed), so they are hidden from the drawers.
// Presets still grant them and stored values are untouched; only the
// checkbox rows are hidden.
export const HIDDEN_PERMISSIONS = new Set<string>([
  "INVENTORY",
  "CREATION",
  "REPORT",
  "ACCOUNTS",
  "ACCOUNTS_PAYABLE",
  "ACCOUNTS_RECEIVABLE",
  "PURCHASE_HISTORY",
  "MASTER_DATA_IMPORT",
  "COMPANY_SETTINGS",
  "TAX_SETTINGS",
  "BACKUP",
  "SECURITY",
  "SYSTEM_SETTINGS",
  "FINAL_REPORT",
  "TAX_REPORT",
  "CHEQUE_REPORT",
  // Pages hidden from the menu (unused): no point granting them. Presets still carry the keys.
  "DEPARTMENTS",
  "COUNTRIES",
]);

// Every page permission a sidebar item can require, under its sidebar
// menu. Pages a business-category preset does not grant are still listed
// (unticked) so Super Admin can grant them. Backend-valid keys only.
const CATALOG_GROUPS: { label: string; permissions: string[] }[] = [
  { label: "Dashboard", permissions: ["DASHBOARD"] },
  {
    label: "Sales",
    permissions: [
      "POS",
      "BILLING",
      "QUOTATION",
      "SALES_ORDER",
      "DELIVERY_NOTE",
      "PROFORMA_INVOICE",
      "SERVICE_INVOICE",
      "INVOICE_CANCEL",
      "SALES_RETURN",
      "TRANSACTION_HISTORY",
      "LEDGER_FUND",
    ],
  },
  {
    label: "Purchase",
    permissions: [
      "PURCHASE",
      "PURCHASE_RETURN",
      "PURCHASE_ORDER",
      "STOCK",
      "STOCK_ADJUSTMENT",
      "UOM_BASE_UNIT_APPROVE",
      "PRICE_OVERRIDE_APPROVE",
      "PRICE_LIST",
      "STOCK_WRITE_OFF",
    ],
  },
  {
    label: "Accounting",
    permissions: [
      "PAYMENT",
      "RECEIPT",
      "JOURNAL",
      "CREDIT_NOTE",
      "DEBIT_NOTE",
      "PETTY_CASH",
      "BANK_RECONCILIATION",
    ],
  },
  {
    label: "Inventory",
    permissions: [
      "ITEM",
      "PRICE_CHANGE",
      "CUSTOMER",
      "SUPPLIER",
      "BRANCH",
      "STOCK_LOCATION",
      "USERS",
      "EMPLOYEE",
      "DEPARTMENTS",
      "VEHICLE",
      "COUNTRIES",
      "LEDGER",
      "ACCOUNT_GROUPS",
      "BANK",
      "TAX_MASTER",
      "UNIT",
      "CATEGORY",
      "BARCODE_SERIES",
      "STOCK_ADJUSTMENT_TYPE",
      "OFFER",
      "BUNDLE",
    ],
  },
  {
    label: "Report",
    permissions: [
      "PURCHASE_REPORT",
      "PURCHASE_RETURN_REPORT",
      "SALES_REPORT",
      "SERVICE_REPORT",
      "SALES_RETURN_REPORT",
      "PROFIT_LOSS_REPORT",
      "BALANCE_SHEET_REPORT",
      "TRIAL_BALANCE_REPORT",
      "TAX_SUMMARY_REPORT",
      "INPUT_TAX_REPORT",
      "OUTPUT_TAX_REPORT",
      "STOCK_REPORT",
      "OPENING_STOCK_REPORT",
      "STOCK_ADJUSTMENT_REPORT",
      "ITEM_EXPIRY_REPORT",
      "LEDGER_REPORT",
      "USER_ACTIVITY_REPORT",
      "AUDIT_REPORT",
      "BRANCH_REPORT",
      "DAY_BOOK_REPORT",
      "CASH_BOOK_REPORT",
      "BANK_BOOK_REPORT",
      "CHEQUE_REGISTER_REPORT",
      "PDC_REPORT",
    ],
  },
  {
    label: "Settings",
    permissions: ["SETTINGS", "SYSTEM_SETTINGS", "BARCODE"],
  },
];

// Permission key -> the page name shown in the sidebar.
const PERMISSION_LABELS: Record<string, string> = {
  DASHBOARD: "Dashboard / Dashboard Shortcuts",

  // Sales
  POS: "POS",
  BILLING: "Sales (Invoice)",
  QUOTATION: "Quotation",
  SALES_ORDER: "Sales Order",
  DELIVERY_NOTE: "Delivery Note",
  PROFORMA_INVOICE: "Proforma Invoice",
  SERVICE_INVOICE: "Service Invoice",
  INVOICE_CANCEL: "Cancel Invoice",
  SALES_RETURN: "Sales Return",
  TRANSACTION_HISTORY: "Transaction Report",
  LEDGER_FUND: "Ledger Fund",
  KOT: "KOT",
  KOT_MASTERS: "KOT Masters",
  KDS_SCREEN: "Kitchen display (KDS)",
  WAITER_SCREEN: "Waiter screen",
  KOT_TABLE_TRANSFER: "Transfer tables",

  // Purchase
  PURCHASE: "Purchase",
  PURCHASE_RETURN: "Purchase Return",
  PURCHASE_ORDER: "Purchase Order",
  STOCK: "Stock",
  STOCK_ADJUSTMENT: "Stock Adjustment",

  // Accounting
  PAYMENT: "Payment",
  RECEIPT: "Receipt",
  JOURNAL: "Journal / Contra",
  CREDIT_NOTE: "Credit Note",
  DEBIT_NOTE: "Debit Note",
  UOM_BASE_UNIT_APPROVE: "Approve Legacy Base Unit",
  PRICE_OVERRIDE_APPROVE: "Approve Below-Minimum Price",
  PRICE_LIST: "Price Lists",
  STOCK_WRITE_OFF: "Stock Write-off",
  PETTY_CASH: "Petty Cash",
  BANK_RECONCILIATION: "Bank Reconciliation",

  // Inventory (masters)
  ITEM: "Item",
  PRICE_CHANGE: "Change Prices",
  CUSTOMER: "Customer",
  SUPPLIER: "Supplier",
  BRANCH: "Branch",
  STOCK_LOCATION: "Warehouse / Stock Location",
  USERS: "Users",
  EMPLOYEE: "Employee",
  DEPARTMENTS: "Departments",
  VEHICLE: "Vehicle",
  COUNTRIES: "Counter",
  LEDGER: "Ledger",
  ACCOUNT_GROUPS: "Account Groups",
  BANK: "Bank",
  TAX_MASTER: "Tax & Tax Models",
  UNIT: "Units & Categories - Units",
  CATEGORY: "Units & Categories - Categories",
  BARCODE_SERIES: "Barcode Series",
  STOCK_ADJUSTMENT_TYPE: "Stock Adjustment Type",
  OFFER: "Offers & Combos - Offers",
  BUNDLE: "Offers & Combos - Combos",

  // Report
  PURCHASE_REPORT: "Purchase Report",
  PURCHASE_RETURN_REPORT: "Purchase Return Report",
  SALES_REPORT: "Sales / Offers / KOT Report",
  SERVICE_REPORT: "Service Report",
  SALES_RETURN_REPORT: "Sales Return Report",
  PROFIT_LOSS_REPORT: "Profit & Loss",
  BALANCE_SHEET_REPORT: "Balance Sheet",
  TRIAL_BALANCE_REPORT: "Trial Balance",
  TAX_REPORT: "Tax Report (all)",
  TAX_SUMMARY_REPORT: "Tax Summary",
  INPUT_TAX_REPORT: "Input Tax Report",
  OUTPUT_TAX_REPORT: "Output Tax Report",
  FINAL_REPORT: "Final Report (legacy)",
  STOCK_REPORT: "Stock Report",
  OPENING_STOCK_REPORT: "Opening Stock Report",
  STOCK_ADJUSTMENT_REPORT: "Stock Adjustments Report",
  ITEM_EXPIRY_REPORT: "Item Expiry Report",
  LEDGER_REPORT: "Ledger Report",
  USER_ACTIVITY_REPORT: "User Activity Report",
  AUDIT_REPORT: "Audit Report",
  BRANCH_REPORT: "Branch Report",
  DAY_BOOK_REPORT: "Day Book Report",
  CASH_BOOK_REPORT: "Cash Book Report",
  BANK_BOOK_REPORT: "Bank Book Report",
  CHEQUE_REPORT: "Cheque Report (all)",
  CHEQUE_REGISTER_REPORT: "Cheque Register",
  PDC_REPORT: "PDC Report",

  // Settings
  SETTINGS: "General Settings / Print",
  SYSTEM_SETTINGS: "System Settings",
  BARCODE: "Barcode Designer",

  // Umbrella / retired keys kept so existing records still display
  INVENTORY: "Inventory (legacy)",
  CREATION: "Creation (legacy)",
  REPORT: "Report (legacy)",
  ACCOUNTS: "Accounts (legacy)",
  ACCOUNTS_PAYABLE: "Accounts Payable (legacy)",
  ACCOUNTS_RECEIVABLE: "Accounts Receivable (legacy)",
  PURCHASE_HISTORY: "Purchase History (legacy)",
  MASTER_DATA_IMPORT: "Master Data Import (legacy)",
  COMPANY_SETTINGS: "Company Settings (legacy)",
  TAX_SETTINGS: "Tax Settings (legacy)",
  BACKUP: "Backup (legacy)",
  SECURITY: "Security (legacy)",
};

// Readable name for a permission key; falls back to a prettified key so a
// newly added backend permission is never shown as a blank.
export function permissionLabel(key: string): string {
  if (PERMISSION_LABELS[key]) return PERMISSION_LABELS[key];
  return key
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

type Group = { label: string; permissions: string[] };

// Groups permissions the way the sidebar does. Every page permission goes
// under its sidebar menu (Sales / Purchase / Accounting / Inventory /
// Report / Settings); when includeCatalog is set, sidebar pages the source
// groups do not contain are added too, so they can be ticked. Legacy
// umbrella keys keep their original group (renamed to the sidebar name).
// Preset contents are untouched: added pages are only extra options.
export function buildDrawerGroups(
  groups: Group[],
  options: { includeCatalog?: boolean } = {},
): Group[] {
  const byLabel = new Map<string, string[]>();
  const seen = new Set<string>();
  const present = new Set(groups.flatMap((g) => g.permissions));

  const add = (label: string, perm: string) => {
    if (HIDDEN_PERMISSIONS.has(perm)) return;
    if (seen.has(perm)) return;
    seen.add(perm);
    if (!byLabel.has(label)) byLabel.set(label, []);
    byLabel.get(label)!.push(perm);
  };

  // 1) sidebar pages, under their sidebar menu
  CATALOG_GROUPS.forEach((g) =>
    g.permissions.forEach((p) => {
      if (options.includeCatalog || present.has(p)) add(g.label, p);
    }),
  );

  // 2) everything else (umbrella/legacy keys) stays where it was
  groups.forEach((g) => {
    const label = GROUP_LABEL_RENAMES[g.label] ?? g.label;
    g.permissions.forEach((p) => add(label, p));
  });

  const rank = (label: string) => {
    const i = GROUP_ORDER.indexOf(label);
    return i === -1 ? GROUP_ORDER.length : i;
  };

  return Array.from(byLabel.entries())
    .map(([label, permissions]) => ({ label, permissions }))
    .sort((a, b) => rank(a.label) - rank(b.label));
}
