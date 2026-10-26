import { useState, useEffect } from "react";
import { useAuthStore } from "../store/authStore";
import { hasPermission } from "../utils/permissionAliases";
import { getTenantId } from "../utils/tenant";

export interface DashboardShortcutItem {
  id: string;
  title: string;
  path: string;
  iconName: string;
  permission?: string;
  color?: "emerald" | "blue";
  group: "Purchase" | "Sales" | "Inventory" | "Accounting" | "Reports" | "Settings";
  description?: string;
}

export const DEFAULT_DASHBOARD_SHORTCUTS: DashboardShortcutItem[] = [
  {
    id: "purchase",
    title: "Purchase",
    path: "/inventory/purchase",
    iconName: "Package",
    permission: "PURCHASE",
    color: "blue",
    group: "Purchase",
    description: "Create and manage purchase invoices",
  },
  {
    id: "purchase-return",
    title: "Purchase Return",
    path: "/inventory/purchase-return",
    iconName: "Undo2",
    permission: "PURCHASE_RETURN",
    color: "blue",
    group: "Purchase",
    description: "Record returns to suppliers",
  },
  {
    id: "sales",
    title: "Sales",
    path: "/billing",
    iconName: "Receipt",
    permission: "BILLING",
    color: "blue",
    group: "Sales",
    description: "Create sales invoices and bills",
  },
  {
    id: "sales-return",
    title: "Sales Return",
    path: "/billing/return",
    iconName: "RotateCcw",
    permission: "SALES_RETURN",
    color: "blue",
    group: "Sales",
    description: "Credit customer returns",
  },
  {
    id: "pos",
    title: "POS",
    path: "/billing/pos",
    iconName: "ShoppingCart",
    permission: "POS",
    color: "emerald",
    group: "Sales",
    description: "Point of Sale terminal",
  },
  {
    id: "users",
    title: "Users",
    path: "/creation/users",
    iconName: "Users",
    permission: "USERS",
    color: "blue",
    group: "Inventory",
    description: "Manage system operators and staff",
  },
];

export const ALL_AVAILABLE_PAGES: DashboardShortcutItem[] = [
  // Purchase
  {
    id: "purchase",
    title: "Purchase",
    path: "/inventory/purchase",
    iconName: "Package",
    permission: "PURCHASE",
    color: "blue",
    group: "Purchase",
    description: "Create and manage purchase invoices",
  },
  {
    id: "purchase-return",
    title: "Purchase Return",
    path: "/inventory/purchase-return",
    iconName: "Undo2",
    permission: "PURCHASE_RETURN",
    color: "blue",
    group: "Purchase",
    description: "Record returns to suppliers",
  },
  {
    id: "purchase-order",
    title: "Purchase Order",
    path: "/inventory/purchase-order",
    iconName: "FileText",
    permission: "PURCHASE_ORDER",
    color: "blue",
    group: "Purchase",
    description: "Create orders for vendors",
  },
  {
    id: "item",
    title: "Item Master",
    path: "/inventory/add-product",
    iconName: "PlusCircle",
    permission: "ITEM",
    color: "blue",
    group: "Purchase",
    description: "Add and configure items & products",
  },
  {
    id: "stock",
    title: "Stock Management",
    path: "/inventory/stock",
    iconName: "Boxes",
    permission: "STOCK",
    color: "blue",
    group: "Purchase",
    description: "Real-time stock valuation and quantities",
  },
  {
    id: "stock-adjustment",
    title: "Stock Adjustment",
    path: "/inventory/stock-adjustment",
    iconName: "SlidersHorizontal",
    permission: "STOCK_ADJUSTMENT",
    color: "blue",
    group: "Purchase",
    description: "Adjust inventory discrepancies",
  },
  {
    id: "purchase-report",
    title: "Purchase Report",
    path: "/inventory/purchase-report",
    iconName: "TrendingUp",
    permission: "PURCHASE_REPORT",
    color: "blue",
    group: "Purchase",
    description: "Detailed procurement analytics",
  },

  // Sales
  {
    id: "pos",
    title: "POS",
    path: "/billing/pos",
    iconName: "ShoppingCart",
    permission: "POS",
    color: "emerald",
    group: "Sales",
    description: "Fast-touch Point of Sale register",
  },
  {
    id: "sales",
    title: "Sales Invoice",
    path: "/billing",
    iconName: "Receipt",
    permission: "BILLING",
    color: "blue",
    group: "Sales",
    description: "Create tax invoices and billing vouchers",
  },
  {
    id: "sales-return",
    title: "Sales Return",
    path: "/billing/return",
    iconName: "RotateCcw",
    permission: "SALES_RETURN",
    color: "blue",
    group: "Sales",
    description: "Process customer credits and returns",
  },
  {
    id: "quotation",
    title: "Quotation",
    path: "/billing/quotation",
    iconName: "FileSpreadsheet",
    permission: "QUOTATION",
    color: "blue",
    group: "Sales",
    description: "Price estimates for prospects",
  },
  {
    id: "sales-order",
    title: "Sales Order",
    path: "/billing/order",
    iconName: "ClipboardList",
    permission: "SALES_ORDER",
    color: "blue",
    group: "Sales",
    description: "Confirmed customer purchase orders",
  },
  {
    id: "delivery-note",
    title: "Delivery Note",
    path: "/billing/delivery",
    iconName: "Truck",
    permission: "DELIVERY_NOTE",
    color: "blue",
    group: "Sales",
    description: "Dispatch and delivery verification",
  },
  {
    id: "proforma-invoice",
    title: "Proforma Invoice",
    path: "/billing/proforma",
    iconName: "FileCheck",
    permission: "PROFORMA_INVOICE",
    color: "blue",
    group: "Sales",
    description: "Preliminary commercial invoices",
  },
  {
    id: "service-invoice",
    title: "Service Invoice",
    path: "/billing/service",
    iconName: "Wrench",
    permission: "SERVICE_INVOICE",
    color: "blue",
    group: "Sales",
    description: "Invoicing for non-stock services",
  },
  {
    id: "transaction-report",
    title: "Transaction History",
    path: "/billing/transaction-report",
    iconName: "Clock",
    permission: "TRANSACTION_HISTORY",
    color: "blue",
    group: "Sales",
    description: "Sales audit trail and receipts history",
  },
  {
    id: "ledger-fund",
    title: "Ledger Fund",
    path: "/billing/ledger",
    iconName: "WalletCards",
    permission: "LEDGER_FUND",
    color: "blue",
    group: "Sales",
    description: "Counter float and ledger funds",
  },

  // Inventory / Creation Masters
  {
    id: "users",
    title: "Users",
    path: "/creation/users",
    iconName: "Users",
    permission: "USERS",
    color: "blue",
    group: "Inventory",
    description: "Operator logins and permission roles",
  },
  {
    id: "customer",
    title: "Customer Master",
    path: "/creation/customer",
    iconName: "UserCheck",
    permission: "CUSTOMER",
    color: "blue",
    group: "Inventory",
    description: "Debtors and customer profiles",
  },
  {
    id: "supplier",
    title: "Supplier Master",
    path: "/creation/supplier",
    iconName: "Building",
    permission: "SUPPLIER",
    color: "blue",
    group: "Inventory",
    description: "Vendors and creditor accounts",
  },
  {
    id: "units-categories",
    title: "Units & Categories",
    path: "/creation/units-categories",
    iconName: "Layers",
    permission: "UNITS_CATEGORIES",
    color: "blue",
    group: "Inventory",
    description: "Product categories and UOM conversions",
  },
  {
    id: "barcode-series",
    title: "Barcode Series",
    path: "/creation/barcode-series",
    iconName: "Barcode",
    permission: "BARCODE_SERIES",
    color: "blue",
    group: "Inventory",
    description: "Prefix and numbering configurations",
  },
  {
    id: "offers-combos",
    title: "Offers & Combos",
    path: "/creation/offers-combos",
    iconName: "Tag",
    permission: "OFFERS_COMBOS",
    color: "blue",
    group: "Inventory",
    description: "Promotional campaigns and item bundles",
  },
  {
    id: "ledger",
    title: "Ledger Master",
    path: "/creation/ledger",
    iconName: "BookOpen",
    permission: "LEDGER",
    color: "blue",
    group: "Inventory",
    description: "Chart of Accounts individual ledgers",
  },
  {
    id: "tax-tax-models",
    title: "Tax & Tax Models",
    path: "/creation/tax-tax-models",
    iconName: "Percent",
    permission: "TAX_MASTER",
    color: "blue",
    group: "Inventory",
    description: "GST, VAT, and split tax structures",
  },
  {
    id: "bank",
    title: "Bank Master",
    path: "/creation/bank",
    iconName: "Landmark",
    permission: "BANK",
    color: "blue",
    group: "Inventory",
    description: "Bank accounts and IFSC configurations",
  },
  {
    id: "branch",
    title: "Branch Master",
    path: "/creation/branch",
    iconName: "GitBranch",
    permission: "BRANCH",
    color: "blue",
    group: "Inventory",
    description: "Multi-branch store locations",
  },
  {
    id: "employee",
    title: "Employee Master",
    path: "/creation/employee",
    iconName: "Contact",
    permission: "EMPLOYEE",
    color: "blue",
    group: "Inventory",
    description: "Staff and sales personnel directory",
  },
  {
    id: "stock-location",
    title: "Stock Location",
    path: "/creation/stock-location",
    iconName: "MapPin",
    permission: "STOCK_LOCATION",
    color: "blue",
    group: "Inventory",
    description: "Warehouses and secondary locations",
  },

  // Accounting
  {
    id: "payment",
    title: "Payment Voucher",
    path: "/accounting/payment",
    iconName: "ArrowUpRight",
    permission: "PAYMENT",
    color: "blue",
    group: "Accounting",
    description: "Supplier disbursements and expenses",
  },
  {
    id: "receipt",
    title: "Receipt Voucher",
    path: "/accounting/receipt",
    iconName: "ArrowDownLeft",
    permission: "RECEIPT",
    color: "blue",
    group: "Accounting",
    description: "Customer settlements and cash inflows",
  },
  {
    id: "journal",
    title: "Journal Voucher",
    path: "/accounting/journal",
    iconName: "BookMarked",
    permission: "JOURNAL",
    color: "blue",
    group: "Accounting",
    description: "General ledger adjustment vouchers",
  },
  {
    id: "contra",
    title: "Contra Voucher",
    path: "/accounting/contra",
    iconName: "Repeat",
    permission: "JOURNAL",
    color: "blue",
    group: "Accounting",
    description: "Cash to bank transfers and withdrawals",
  },
  {
    id: "bank-reconciliation",
    title: "Bank Reconciliation",
    path: "/accounting/bank-reconciliation",
    iconName: "CheckCheck",
    permission: "BANK_RECONCILIATION",
    color: "blue",
    group: "Accounting",
    description: "Match statement balances against GL",
  },
  {
    id: "periodic-close",
    title: "Periodic Close",
    path: "/accounting/periodic-close",
    iconName: "CalendarCheck",
    permission: "JOURNAL",
    color: "blue",
    group: "Accounting",
    description: "Stock valuation adjustment close",
  },
  {
    id: "petty-cash",
    title: "Petty Cash",
    path: "/accounting/petty-cash",
    iconName: "Coins",
    permission: "PETTY_CASH",
    color: "blue",
    group: "Accounting",
    description: "Daily office expenses and petty float",
  },

  // Reports
  {
    id: "sales-report",
    title: "Sales Report",
    path: "/report/sales-report",
    iconName: "BarChart2",
    permission: "SALES_REPORT",
    color: "blue",
    group: "Reports",
    description: "Revenue, customer sales, and billing stats",
  },
  {
    id: "profit-loss",
    title: "Profit & Loss",
    path: "/report/profit-loss-report",
    iconName: "PieChart",
    permission: "PROFIT_LOSS_REPORT",
    color: "blue",
    group: "Reports",
    description: "Periodic income, COGS, and net margin",
  },
  {
    id: "balance-sheet",
    title: "Balance Sheet",
    path: "/report/balance-sheet-report",
    iconName: "Scale",
    permission: "BALANCE_SHEET_REPORT",
    color: "blue",
    group: "Reports",
    description: "Assets, liabilities, and retained equity",
  },
  {
    id: "trial-balance",
    title: "Trial Balance",
    path: "/report/trial-balance-report",
    iconName: "Activity",
    permission: "TRIAL_BALANCE_REPORT",
    color: "blue",
    group: "Reports",
    description: "Debit and credit closing ledger balances",
  },
  {
    id: "day-book",
    title: "Day Book",
    path: "/report/day-book",
    iconName: "Calendar",
    permission: "DAY_BOOK_REPORT",
    color: "blue",
    group: "Reports",
    description: "Complete daily transaction ledger log",
  },
  {
    id: "cash-book",
    title: "Cash Book",
    path: "/report/cash-book",
    iconName: "Banknote",
    permission: "CASH_BOOK_REPORT",
    color: "blue",
    group: "Reports",
    description: "Cash transactions and physical balances",
  },

  // Settings
  {
    id: "settings-dashboard-shortcuts",
    title: "Dashboard Shortcuts",
    path: "/settings/dashboard-shortcuts",
    iconName: "LayoutGrid",
    permission: "DASHBOARD",
    color: "blue",
    group: "Settings",
    description: "Configure buttons displayed on dashboard",
  },
  {
    id: "print-settings",
    title: "Print Settings",
    path: "/settings/print",
    iconName: "Printer",
    permission: "SETTINGS",
    color: "blue",
    group: "Settings",
    description: "Thermal and A4 invoice template designer",
  },
  {
    id: "barcode-settings",
    title: "Barcode Designer",
    path: "/settings/barcode",
    iconName: "Scan",
    permission: "BARCODE",
    color: "blue",
    group: "Settings",
    description: "Label print layouts and barcode styles",
  },
];

export function getShortcutsStorageKey(
  role?: string | null,
  userId?: number | string | null,
  tenantId?: number | string | null,
): string {
  const resolvedTenant =
    tenantId !== undefined && tenantId !== null
      ? String(tenantId)
      : String(getTenantId() ?? "default_tenant");
  const userSegment = userId !== undefined && userId !== null ? String(userId) : "current";
  const roleSegment = role || "user";
  return `paynttax_dashboard_shortcuts_${resolvedTenant}_${roleSegment}_${userSegment}`;
}

export function loadUserShortcuts(
  role?: string | null,
  userId?: number | string | null,
  tenantId?: number | string | null,
): DashboardShortcutItem[] {
  try {
    const key = getShortcutsStorageKey(role, userId, tenantId);
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.error("Failed to load dashboard shortcuts preferences:", err);
  }
  return DEFAULT_DASHBOARD_SHORTCUTS;
}

export function saveUserShortcuts(
  role: string | null | undefined,
  userId: number | string | null | undefined,
  shortcuts: DashboardShortcutItem[],
  tenantId?: number | string | null,
): void {
  try {
    const key = getShortcutsStorageKey(role, userId, tenantId);
    localStorage.setItem(key, JSON.stringify(shortcuts));
    window.dispatchEvent(new Event("paynttax-dashboard-shortcuts-updated"));
  } catch (err) {
    console.error("Failed to save dashboard shortcuts preferences:", err);
  }
}

export function resetUserShortcuts(
  role?: string | null,
  userId?: number | string | null,
  tenantId?: number | string | null,
): DashboardShortcutItem[] {
  try {
    const key = getShortcutsStorageKey(role, userId, tenantId);
    localStorage.removeItem(key);
    window.dispatchEvent(new Event("paynttax-dashboard-shortcuts-updated"));
  } catch (err) {
    console.error("Failed to reset dashboard shortcuts preferences:", err);
  }
  return DEFAULT_DASHBOARD_SHORTCUTS;
}

export function useDashboardShortcuts() {
  const role = useAuthStore((state) => state.role);
  const userId = useAuthStore((state) => state.userId);
  const permissions = useAuthStore((state) => state.permissions) || [];
  const tenantId = getTenantId();

  const [shortcuts, setShortcuts] = useState<DashboardShortcutItem[]>(() =>
    loadUserShortcuts(role, userId, tenantId),
  );

  useEffect(() => {
    const refresh = () => setShortcuts(loadUserShortcuts(role, userId, tenantId));
    refresh();
    window.addEventListener("paynttax-dashboard-shortcuts-updated", refresh);
    return () => {
      window.removeEventListener("paynttax-dashboard-shortcuts-updated", refresh);
    };
  }, [role, userId, tenantId]);

  // Filter to only shortcuts the user is currently authorized to view
  return shortcuts.filter((item) => {
    if (!item.permission) return true;
    return permissions.includes("ALL") || hasPermission(permissions, item.permission);
  });
}
