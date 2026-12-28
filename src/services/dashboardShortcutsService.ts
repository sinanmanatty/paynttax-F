import { useState, useEffect } from "react";
import { useAuthStore } from "../store/authStore";
import { hasPermission } from "../utils/permissionAliases";
import { getTenantId } from "../utils/tenant";
import { LAUNDRY_ORDER_VIEW, laundrySidebarConfig } from "../config/laundrySidebar";
import type { SidebarItem } from "../types/sidebar";

export interface DashboardShortcutItem {
  id: string;
  title: string;
  path: string;
  iconName: string;
  permission?: string;
  anyPermission?: string[];
  color?: "emerald" | "blue";
  group: "Laundry" | "Purchase" | "Sales" | "Inventory" | "Accounting" | "Reports" | "KOT" | "Settings";
  description?: string;
  /** Same business-category gate the sidebar uses (config/sidebar.ts). */
  requiresCategory?: string[];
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
    id: "kot-kds",
    title: "Kitchen Display",
    path: "/kds",
    iconName: "Monitor",
    permission: "KDS_SCREEN",
    color: "emerald",
    group: "KOT",
    description: "Live kitchen display screen",
    requiresCategory: ["RESTAURANT", "CAFE"],
  },
  {
    id: "kot-waiter",
    title: "Waiter Screen",
    path: "/waiter",
    iconName: "Utensils",
    permission: "WAITER_SCREEN",
    color: "emerald",
    group: "KOT",
    description: "Table & waiter ordering screen",
    requiresCategory: ["RESTAURANT", "CAFE"],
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

// Laundry & Dry Cleaning shops: their own pages (paths match config/laundrySidebar.ts).
const LAUNDRY = ["LAUNDRY"];
const laundryPage = (
  id: string,
  title: string,
  path: string,
  iconName: string,
  permission: string,
  description: string,
  group: DashboardShortcutItem["group"] = "Laundry",
): DashboardShortcutItem => ({
  id, title, path, iconName, permission, description, group, color: "blue", requiresCategory: LAUNDRY,
});

const LAUNDRY_PAGES: DashboardShortcutItem[] = [
  { ...laundryPage("laundry-new-order", "New Order", "/laundry/new", "PlusCircle", "LAUNDRY_ORDER", "Take in garments and print the receipt"), color: "emerald" },
  { ...laundryPage("laundry-orders", "Laundry Orders", "/laundry/new?view=orders", "ClipboardList", "LAUNDRY_ORDER", "Find, ready, bill and hand over orders"), anyPermission: LAUNDRY_ORDER_VIEW },
  laundryPage("laundry-price-list", "Price List", "/laundry/masters/price-list", "Tag", "LAUNDRY_MASTERS", "Garment and service rates"),
  laundryPage("laundry-offers", "Laundry Offers", "/laundry/offers", "Percent", "LAUNDRY_MASTERS", "Discounts and offers on orders"),
  laundryPage("laundry-report-orders", "Laundry Order Report", "/laundry/reports?report=orders", "BarChart2", "LAUNDRY_REPORT", "Orders received in a period", "Reports"),
  laundryPage("laundry-report-pending", "Pending Orders", "/laundry/reports?report=pending", "Clock", "LAUNDRY_REPORT", "Orders not yet handed over", "Reports"),
  laundryPage("laundry-report-outstanding", "Pending Payments", "/laundry/reports?report=outstanding", "WalletCards", "LAUNDRY_REPORT", "Orders with a balance to collect", "Reports"),
  laundryPage("laundry-report-service-revenue", "Service Sales Report", "/laundry/reports?report=service-revenue", "TrendingUp", "LAUNDRY_REPORT", "Sales by service", "Reports"),
  laundryPage("laundry-report-cancelled", "Cancelled Orders", "/laundry/reports?report=cancelled", "Undo2", "LAUNDRY_REPORT", "Orders cancelled in a period", "Reports"),
  laundryPage("laundry-settings", "Laundry Settings", "/laundry/settings", "Wrench", "LAUNDRY_SETTINGS", "Workflow, tokens and order rules", "Settings"),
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

  // Added from config/sidebar.ts (same routes + permission keys)
  {
    id: "debit-note",
    title: "Debit Note",
    path: "/inventory/debit-note",
    iconName: "FileText",
    permission: "DEBIT_NOTE",
    color: "blue",
    group: "Accounting",
    description: "Record debit notes to suppliers",
  },
  {
    id: "credit-note",
    title: "Credit Note",
    path: "/billing/credit-note",
    iconName: "FileCheck",
    permission: "CREDIT_NOTE",
    color: "blue",
    group: "Accounting",
    description: "Record credit notes to customers",
  },
  {
    id: "inventory-units",
    title: "Inventory Units",
    path: "/inventory/units",
    iconName: "Boxes",
    permission: "STOCK",
    color: "blue",
    group: "Inventory",
    description: "Serialized unit tracking",
    requiresCategory: ["HYPERMARKET"],
  },
  {
    id: "unit-transfers",
    title: "Serialized Transfers",
    path: "/inventory/unit-transfers",
    iconName: "Repeat",
    permission: "STOCK",
    color: "blue",
    group: "Inventory",
    description: "Transfer serialized units",
    requiresCategory: ["HYPERMARKET"],
  },
  {
    id: "vehicle",
    title: "Vehicle",
    path: "/creation/vehicle",
    iconName: "Truck",
    permission: "VEHICLE",
    color: "blue",
    group: "Inventory",
    description: "Manage vehicles",
  },
  {
    id: "account-groups",
    title: "Account Groups",
    path: "/creation/account-groups",
    iconName: "BookMarked",
    permission: "ACCOUNT_GROUPS",
    color: "blue",
    group: "Inventory",
    description: "Chart of accounts groups",
  },
  {
    id: "stock-adjustment-type",
    title: "Stock Adjustment Type",
    path: "/creation/stock-adjustment-type",
    iconName: "SlidersHorizontal",
    permission: "STOCK_ADJUSTMENT_TYPE",
    color: "blue",
    group: "Inventory",
    description: "Stock adjustment reasons",
  },
  {
    id: "kot-order-type",
    title: "Order Type",
    path: "/kot-masters/order-type",
    iconName: "ClipboardList",
    permission: "KOT_MASTERS",
    color: "blue",
    group: "KOT",
    description: "KOT order types",
    requiresCategory: ["RESTAURANT", "CAFE"],
  },
  {
    id: "kot-kitchens",
    title: "Kitchen Master",
    path: "/kot-masters/kitchens",
    iconName: "Building",
    permission: "KOT_MASTERS",
    color: "blue",
    group: "KOT",
    description: "Kitchen stations",
    requiresCategory: ["RESTAURANT", "CAFE"],
  },
  {
    id: "kot-floors",
    title: "Floor Master",
    path: "/kot-masters/floors",
    iconName: "Layers",
    permission: "KOT_MASTERS",
    color: "blue",
    group: "KOT",
    description: "Dining floors",
    requiresCategory: ["RESTAURANT", "CAFE"],
  },
  {
    id: "kot-sections",
    title: "Section Master",
    path: "/kot-masters/sections",
    iconName: "GitBranch",
    permission: "KOT_MASTERS",
    color: "blue",
    group: "KOT",
    description: "Dining sections",
    requiresCategory: ["RESTAURANT", "CAFE"],
  },
  {
    id: "kot-tables",
    title: "Table Master",
    path: "/kot-masters/tables",
    iconName: "MapPin",
    permission: "KOT_MASTERS",
    color: "blue",
    group: "KOT",
    description: "Dining tables",
    requiresCategory: ["RESTAURANT", "CAFE"],
  },
  {
    id: "kot-preparation-message",
    title: "Preparation Message Master",
    path: "/kot-masters/preparation-message",
    iconName: "Tag",
    permission: "KOT_MASTERS",
    color: "blue",
    group: "KOT",
    description: "Kitchen preparation notes",
    requiresCategory: ["RESTAURANT", "CAFE"],
  },
  {
    id: "kot-kds",
    title: "Kitchen Display",
    path: "/kds",
    iconName: "Monitor",
    permission: "KDS_SCREEN",
    color: "blue",
    group: "KOT",
    description: "Live kitchen display screen",
    requiresCategory: ["RESTAURANT", "CAFE"],
  },
  {
    id: "kot-waiter",
    title: "Waiter Screen",
    path: "/waiter",
    iconName: "Utensils",
    permission: "WAITER_SCREEN",
    color: "blue",
    group: "KOT",
    description: "Table & waiter ordering screen",
    requiresCategory: ["RESTAURANT", "CAFE"],
  },
  {
    id: "report-purchase-report",
    title: "Purchase Report",
    path: "/report/purchase-report",
    iconName: "TrendingUp",
    permission: "PURCHASE_REPORT",
    color: "blue",
    group: "Reports",
    description: "Purchase register",
  },
  {
    id: "report-purchase-return",
    title: "Purchase Return Report",
    path: "/report/purchase-return-report",
    iconName: "Undo2",
    permission: "PURCHASE_RETURN_REPORT",
    color: "blue",
    group: "Reports",
    description: "Purchase returns",
  },
  {
    id: "report-offers",
    title: "Offers Report",
    path: "/report/offers-report",
    iconName: "Tag",
    permission: "SALES_REPORT",
    color: "blue",
    group: "Reports",
    description: "Offers and combos sold",
  },
  {
    id: "report-service",
    title: "Service Report",
    path: "/report/service-report",
    iconName: "Wrench",
    permission: "SERVICE_REPORT",
    color: "blue",
    group: "Reports",
    description: "Service invoices",
  },
  {
    id: "report-sales-return",
    title: "Sales Return Report",
    path: "/report/sales-return-report",
    iconName: "RotateCcw",
    permission: "SALES_RETURN_REPORT",
    color: "blue",
    group: "Reports",
    description: "Sales returns",
  },
  {
    id: "report-input-tax",
    title: "Input Tax Report",
    path: "/report/input-tax-report",
    iconName: "Percent",
    permission: "INPUT_TAX_REPORT",
    color: "blue",
    group: "Reports",
    description: "Tax paid on purchases",
  },
  {
    id: "report-output-tax",
    title: "Output Tax Report",
    path: "/report/output-tax-report",
    iconName: "Percent",
    permission: "OUTPUT_TAX_REPORT",
    color: "blue",
    group: "Reports",
    description: "Tax collected on sales",
  },
  {
    id: "report-tax-summary",
    title: "Tax Summary",
    path: "/report/tax-summary-report",
    iconName: "Percent",
    permission: "TAX_SUMMARY_REPORT",
    color: "blue",
    group: "Reports",
    description: "Input vs output tax",
  },
  {
    id: "report-stock",
    title: "Stock Report",
    path: "/report/stock-report",
    iconName: "Boxes",
    permission: "STOCK_REPORT",
    color: "blue",
    group: "Reports",
    description: "Current stock position",
  },
  {
    id: "report-opening-stock",
    title: "Opening Stock Report",
    path: "/report/opening-stock-report",
    iconName: "Boxes",
    permission: "OPENING_STOCK_REPORT",
    color: "blue",
    group: "Reports",
    description: "Opening stock",
  },
  {
    id: "report-stock-adjustment",
    title: "Stock Adjustments Report",
    path: "/report/stock-adjustment-report",
    iconName: "SlidersHorizontal",
    permission: "STOCK_ADJUSTMENT_REPORT",
    color: "blue",
    group: "Reports",
    description: "Stock adjustment history",
  },
  {
    id: "report-item-expiry",
    title: "Item Expiry Report",
    path: "/report/item-expiry-report",
    iconName: "Calendar",
    permission: "ITEM_EXPIRY_REPORT",
    color: "blue",
    group: "Reports",
    description: "Expiring items",
  },
  {
    id: "report-ledger",
    title: "Ledger Report",
    path: "/report/ledger-report",
    iconName: "BookOpen",
    permission: "LEDGER_REPORT",
    color: "blue",
    group: "Reports",
    description: "Ledger statements",
  },
  {
    id: "report-user-activity",
    title: "User Activity Report",
    path: "/report/user-activity",
    iconName: "Activity",
    permission: "USER_ACTIVITY_REPORT",
    color: "blue",
    group: "Reports",
    description: "User actions log",
  },
  {
    id: "report-audit",
    title: "Audit Report",
    path: "/report/audit-report",
    iconName: "FileCheck",
    permission: "AUDIT_REPORT",
    color: "blue",
    group: "Reports",
    description: "Audit trail",
  },
  {
    id: "report-branch",
    title: "Branch Report",
    path: "/report/branch-report",
    iconName: "GitBranch",
    permission: "BRANCH_REPORT",
    color: "blue",
    group: "Reports",
    description: "Branch-wise figures",
  },
  {
    id: "report-bank-book",
    title: "Bank Book Report",
    path: "/report/bank-book",
    iconName: "Landmark",
    permission: "BANK_BOOK_REPORT",
    color: "blue",
    group: "Reports",
    description: "Bank transactions",
  },
  {
    id: "report-cheque-register",
    title: "Cheque Register",
    path: "/report/cheque-register",
    iconName: "FileSpreadsheet",
    permission: "CHEQUE_REGISTER_REPORT",
    color: "blue",
    group: "Reports",
    description: "Cheque tracking",
  },
  {
    id: "report-pdc",
    title: "PDC Report",
    path: "/report/pdc-report",
    iconName: "Clock",
    permission: "PDC_REPORT",
    color: "blue",
    group: "Reports",
    description: "Post-dated cheques",
  },
  {
    id: "report-kot",
    title: "KOT Report",
    path: "/report/kot-report",
    iconName: "ClipboardList",
    permission: "SALES_REPORT",
    color: "blue",
    group: "Reports",
    description: "Kitchen order tickets",
    requiresCategory: ["RESTAURANT", "CAFE"],
  },
  {
    id: "report-item-sales",
    title: "Item-wise Sales Report",
    path: "/report/item-sales-report",
    iconName: "ClipboardList",
    permission: "SALES_REPORT",
    color: "blue",
    group: "Reports",
    description: "What each item sold",
  },
  {
    id: "report-refire",
    title: "Refire Report",
    path: "/report/refire-report",
    iconName: "ClipboardList",
    permission: "KOT_MASTERS",
    color: "blue",
    group: "Reports",
    description: "Dishes cooked again, and why",
    requiresCategory: ["RESTAURANT", "CAFE"],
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

  // Laundry
  ...LAUNDRY_PAGES,
];

const byIds = (ids: string[]): DashboardShortcutItem[] =>
  ids.map((id) => ALL_AVAILABLE_PAGES.find((page) => page.id === id)).filter((page): page is DashboardShortcutItem => !!page);

const LAUNDRY_DEFAULT_IDS = [
  "laundry-new-order",
  "laundry-orders",
  "laundry-report-pending",
  "laundry-report-outstanding",
  "receipt",
  "laundry-report-orders",
];

/** Default shortcuts for the shop type: laundry shops get laundry pages, everyone else the standard set. */
export function getDefaultShortcuts(businessCategory?: string | null): DashboardShortcutItem[] {
  return businessCategory === "LAUNDRY"
    ? byIds(LAUNDRY_DEFAULT_IDS)
    : DEFAULT_DASHBOARD_SHORTCUTS.filter((page) => isShortcutForCategory(page, businessCategory)); // no kitchen for a shop
}

const collectPaths = (items: SidebarItem[], into: Set<string>): Set<string> => {
  for (const item of items) {
    if (item.path && item.path !== "#") into.add(item.path);
    if (item.children) collectPaths(item.children, into);
  }
  return into;
};

/**
 * Whether a page belongs on this shop type's shortcut list. Laundry shops only
 * get pages that are in their own sidebar (config/laundrySidebar.ts), so POS,
 * Sales Invoice, Purchase and the like never show up; other shop types never
 * see laundry pages.
 */
export function isShortcutForCategory(
  page: DashboardShortcutItem,
  businessCategory?: string | null,
  role?: string | null,
): boolean {
  if (businessCategory === "LAUNDRY") {
    const nav = laundrySidebarConfig[role || "admin"] ?? laundrySidebarConfig.admin;
    const paths = collectPaths(nav, new Set());
    // Orders is a view of the New Order page, so it has no sidebar entry of its own.
    if (paths.has("/laundry/new")) paths.add("/laundry/new?view=orders");
    return paths.has(page.path);
  }
  return !page.requiresCategory || (!!businessCategory && page.requiresCategory.includes(businessCategory));
}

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

// Saved entries are full copies of page objects, so they can go stale.
// Re-resolve each by id against the current master list (drops removed pages,
// refreshes title/path/permission/group/category) while keeping saved order.
function syncSavedShortcuts(
  saved: unknown[],
  businessCategory?: string | null,
  role?: string | null,
): DashboardShortcutItem[] {
  const byId = new Map(ALL_AVAILABLE_PAGES.map((p) => [p.id, p]));
  const seen = new Set<string>();
  const synced: DashboardShortcutItem[] = [];
  for (const entry of saved) {
    const id = entry && typeof (entry as { id?: unknown }).id === "string" ? (entry as { id: string }).id : "";
    const current = byId.get(id);
    if (!current || seen.has(current.id)) continue;
    if (!isShortcutForCategory(current, businessCategory, role)) {
      // A laundry shop holding POS / Purchase / Sales entries has a list saved
      // before laundry shortcuts existed: start it on the laundry defaults.
      if (businessCategory === "LAUNDRY") return getDefaultShortcuts(businessCategory);
      continue;
    }
    seen.add(current.id);
    synced.push(current);
  }
  return synced.length > 0 ? synced : getDefaultShortcuts(businessCategory);
}

export function loadUserShortcuts(
  role?: string | null,
  userId?: number | string | null,
  tenantId?: number | string | null,
  businessCategory?: string | null,
): DashboardShortcutItem[] {
  try {
    const key = getShortcutsStorageKey(role, userId, tenantId);
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return syncSavedShortcuts(parsed, businessCategory, role);
      }
    }
  } catch (err) {
    console.error("Failed to load dashboard shortcuts preferences:", err);
  }
  return getDefaultShortcuts(businessCategory);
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
  businessCategory?: string | null,
): DashboardShortcutItem[] {
  try {
    const key = getShortcutsStorageKey(role, userId, tenantId);
    localStorage.removeItem(key);
    window.dispatchEvent(new Event("paynttax-dashboard-shortcuts-updated"));
  } catch (err) {
    console.error("Failed to reset dashboard shortcuts preferences:", err);
  }
  return getDefaultShortcuts(businessCategory);
}

export function useDashboardShortcuts() {
  const role = useAuthStore((state) => state.role);
  const userId = useAuthStore((state) => state.userId);
  const permissions = useAuthStore((state) => state.permissions) || [];
  const businessCategory = useAuthStore((state) => state.businessCategory);
  const tenantId = getTenantId();

  const [shortcuts, setShortcuts] = useState<DashboardShortcutItem[]>(() =>
    loadUserShortcuts(role, userId, tenantId, businessCategory),
  );

  useEffect(() => {
    const refresh = () => setShortcuts(loadUserShortcuts(role, userId, tenantId, businessCategory));
    refresh();
    window.addEventListener("paynttax-dashboard-shortcuts-updated", refresh);
    return () => {
      window.removeEventListener("paynttax-dashboard-shortcuts-updated", refresh);
    };
  }, [role, userId, tenantId, businessCategory]);

  // Filter to only shortcuts the user is currently authorized to view
  return shortcuts.filter((item) => {
    if (!isShortcutForCategory(item, businessCategory, role)) return false;
    if (!item.permission) return true;
    return permissions.includes("ALL") || hasPermission(permissions, item.permission) ||
      !!item.anyPermission?.some((p) => hasPermission(permissions, p));
  });
}
