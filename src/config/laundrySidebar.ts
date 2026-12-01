// Laundry & Dry Cleaning sidebar (spec v5 section 4). Used by Sidebar.tsx ONLY
// when businessCategory === "LAUNDRY"; every other category keeps the
// existing sidebarConfig untouched. Existing pages keep their existing paths.
import {
  BarChart3,
  Calculator,
  FileText,
  LayoutDashboard,
  Package,
  Settings,
  Shirt,
  ShoppingCart,
  Tags,
} from "lucide-react";

import type { SidebarItem } from "../types/sidebar";

const LAUNDRY = ["LAUNDRY"];

const laundryWork: SidebarItem = {
  name: "Laundry",
  icon: Shirt,
  path: "#",
  requiresCategory: LAUNDRY,
  children: [
    { name: "New Order", path: "/laundry/new", permission: "LAUNDRY_ORDER", requiresCategory: LAUNDRY },
    { name: "Orders & Lookup", path: "/laundry/orders", permission: "LAUNDRY_ORDER", requiresCategory: LAUNDRY },
    { name: "Processing", path: "/laundry/processing", permission: "LAUNDRY_PROCESS", requiresCategory: LAUNDRY },
    { name: "Ready & Handover", path: "/laundry/handover", permission: "LAUNDRY_DELIVERY", requiresCategory: LAUNDRY },
    { name: "Billing", path: "/laundry/billing", permission: "LAUNDRY_DELIVERY", requiresCategory: LAUNDRY },
    { name: "Pickup & Delivery", path: "/laundry/delivery", permission: "LAUNDRY_DELIVERY", requiresCategory: LAUNDRY },
  ],
};

// Supplies bought for the shop (detergent, hangers, covers ...): never customer-sale items.
const laundryPurchase: SidebarItem = {
  name: "Laundry Purchase",
  icon: ShoppingCart,
  path: "#",
  requiresCategory: LAUNDRY,
  children: [
    { name: "Purchase Dashboard", path: "/laundry/purchase", permission: "LAUNDRY_PURCHASE", requiresCategory: LAUNDRY },
    { name: "New Purchase", path: "/laundry/purchase/new", permission: "LAUNDRY_PURCHASE", requiresCategory: LAUNDRY },
    { name: "Purchase History", path: "/laundry/purchase/history", permission: "LAUNDRY_PURCHASE", requiresCategory: LAUNDRY },
    { name: "Suppliers", path: "/laundry/purchase/suppliers", permission: "LAUNDRY_PURCHASE", requiresCategory: LAUNDRY },
    { name: "Consumable Items", path: "/laundry/purchase/items", permission: "LAUNDRY_PURCHASE", requiresCategory: LAUNDRY },
  ],
};

const laundryMasters: SidebarItem = {
  name: "Laundry Masters",
  icon: Tags,
  path: "#",
  requiresCategory: LAUNDRY,
  children: [
    { name: "Garments", path: "/laundry/masters/garments", permission: "LAUNDRY_MASTERS", requiresCategory: LAUNDRY },
    { name: "Services", path: "/laundry/masters/services", permission: "LAUNDRY_MASTERS", requiresCategory: LAUNDRY },
    { name: "Price List", path: "/laundry/masters/price-list", permission: "LAUNDRY_MASTERS", requiresCategory: LAUNDRY },
    { name: "Add-ons", path: "/laundry/masters/addons", permission: "LAUNDRY_MASTERS", requiresCategory: LAUNDRY },
    { name: "Offers", path: "/laundry/offers", permission: "LAUNDRY_MASTERS", requiresCategory: LAUNDRY },
  ],
};

const laundryReports: SidebarItem = {
  name: "Laundry Reports",
  path: "/laundry/reports",
  permission: "LAUNDRY_REPORT",
  requiresCategory: LAUNDRY,
};

export const laundrySidebarConfig: Record<string, SidebarItem[]> = {
  admin: [
    { name: "Dashboard", icon: LayoutDashboard, path: "/dashboard", permission: "DASHBOARD" },
    laundryWork,
    laundryMasters,
    laundryPurchase,
    {
      name: "Billing",
      icon: FileText,
      path: "#",
      children: [
        { name: "Service Invoices", path: "/report/service-report", permission: "SERVICE_REPORT" },
        { name: "Payment Collection", path: "/accounting/receipt", permission: "RECEIPT" },
        { name: "Pending Payments", path: "/laundry/reports?report=outstanding", permission: "LAUNDRY_REPORT",
          requiresCategory: LAUNDRY },
      ],
    },
    {
      name: "Accounting",
      icon: Calculator,
      path: "#",
      children: [
        { name: "Payment", path: "/accounting/payment", permission: "PAYMENT" },
        { name: "Journal", path: "/accounting/journal", permission: "JOURNAL" },
        { name: "Contra", path: "/accounting/contra", permission: "JOURNAL" },
        { name: "Petty Cash", path: "/accounting/petty-cash", permission: "PETTY_CASH" },
        { name: "Bank Reconciliation", path: "/accounting/bank-reconciliation", permission: "BANK_RECONCILIATION" },
      ],
    },
    {
      name: "Creation",
      icon: Package,
      path: "#",
      children: [
        { name: "Customer", path: "/creation/customer", permission: "CUSTOMER" },
        { name: "Branch", path: "/creation/branch", permission: "BRANCH" },
        { name: "Users", path: "/creation/users", permission: "USERS" },
        { name: "Employee", path: "/creation/employee", permission: "EMPLOYEE" },
        { name: "Ledger", path: "/creation/ledger", permission: "LEDGER" },
        { name: "Account Groups", path: "/creation/account-groups", permission: "ACCOUNT_GROUPS" },
        { name: "Bank", path: "/creation/bank", permission: "BANK" },
        { name: "Tax & Tax Models", path: "/creation/tax-tax-models", permission: "TAX_MASTER" },
      ],
    },
    {
      name: "Report",
      icon: BarChart3,
      path: "#",
      permission: "REPORT",
      children: [
        laundryReports,
        {
          name: "Tax Report",
          path: "#",
          permission: "TAX_REPORT",
          children: [
            { name: "Output Tax Report", path: "/report/output-tax-report", permission: "OUTPUT_TAX_REPORT" },
            { name: "Tax Summary", path: "/report/tax-summary-report", permission: "TAX_SUMMARY_REPORT" },
          ],
        },
        {
          name: "Cheque Report",
          path: "#",
          permission: "CHEQUE_REPORT",
          children: [
            { name: "Cheque Register", path: "/report/cheque-register", permission: "CHEQUE_REGISTER_REPORT" },
            { name: "PDC Report", path: "/report/pdc-report", permission: "PDC_REPORT" },
          ],
        },
        {
          name: "Final Report",
          path: "#",
          permission: "FINAL_REPORT",
          children: [
            { name: "Profit & Loss", path: "/report/profit-loss-report", permission: "PROFIT_LOSS_REPORT" },
            { name: "Balance Sheet", path: "/report/balance-sheet-report", permission: "BALANCE_SHEET_REPORT" },
            { name: "Trial Balance", path: "/report/trial-balance-report", permission: "TRIAL_BALANCE_REPORT" },
          ],
        },
        { name: "Ledger Report", path: "/report/ledger-report", permission: "LEDGER_REPORT" },
        { name: "Day Book Report", path: "/report/day-book", permission: "DAY_BOOK_REPORT" },
        { name: "Cash Book Report", path: "/report/cash-book", permission: "CASH_BOOK_REPORT" },
        { name: "Bank Book Report", path: "/report/bank-book", permission: "BANK_BOOK_REPORT" },
        { name: "User Activity Report", path: "/report/user-activity", permission: "USER_ACTIVITY_REPORT" },
        { name: "Audit Report", path: "/report/audit-report", permission: "AUDIT_REPORT" },
        { name: "Branch Report", path: "/report/branch-report", permission: "BRANCH_REPORT" },
      ],
    },
    {
      name: "Settings",
      icon: Settings,
      path: "#",
      children: [
        { name: "General Settings", path: "/settings/general", permission: "SETTINGS" },
        { name: "Laundry Settings", path: "/laundry/settings", permission: "LAUNDRY_SETTINGS", requiresCategory: LAUNDRY },
        { name: "Dashboard Shortcuts", path: "/settings/dashboard-shortcuts", permission: "DASHBOARD" },
        { name: "Print", path: "/settings/print", permission: "SETTINGS" },
        { name: "Plan & Billing", path: "/settings/billing", alwaysVisible: true },
      ],
    },
  ],
  // Staff (spec section 4.2): Laundry pages only -- no existing Customer, Receipt,
  // accounting, creation or ledger pages (they show tenant-wide balances).
  user: [
    { name: "Dashboard", icon: LayoutDashboard, path: "/dashboard", permission: "DASHBOARD" },
    laundryWork,
    { ...laundryReports, icon: BarChart3 },
  ],
};
