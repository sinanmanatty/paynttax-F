// Laundry & Dry Cleaning sidebar (spec v5 section 4). Used by Sidebar.tsx ONLY
// when businessCategory === "LAUNDRY"; every other category keeps the
// existing sidebarConfig untouched. Existing pages keep their existing paths.
import {
  BarChart3,
  Calculator,
  LayoutDashboard,
  Package,
  Settings,
  Shirt,
  Tags,
} from "lucide-react";

import type { SidebarItem } from "../types/sidebar";

const LAUNDRY = ["LAUNDRY"];

// Whoever takes, processes or hands over orders can open them.
export const LAUNDRY_ORDER_VIEW = ["LAUNDRY_ORDER", "LAUNDRY_PROCESS", "LAUNDRY_DELIVERY"];

// Opens New Order directly. Orders is reached from the New Order toolbar and the dashboard shortcut.
const laundryWork: SidebarItem = {
  name: "Laundry",
  icon: Shirt,
  path: "/laundry/new",
  permission: "LAUNDRY_ORDER",
  anyPermission: LAUNDRY_ORDER_VIEW,
  requiresCategory: LAUNDRY,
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

// Report > Laundry Reports: a few report pages, each laid out like the Sales Report.
const laundryReport = (name: string, report: string): SidebarItem =>
  ({ name, path: `/laundry/reports?report=${report}`, permission: "LAUNDRY_REPORT", requiresCategory: LAUNDRY });

const laundryReports: SidebarItem = {
  name: "Laundry Reports",
  path: "#",
  permission: "LAUNDRY_REPORT",
  requiresCategory: LAUNDRY,
  children: [
    laundryReport("Laundry Order Report", "orders"),
    laundryReport("Pending Orders", "pending"),
    laundryReport("Pending Payments", "outstanding"),
    laundryReport("Service Sales Report", "service-revenue"),
    laundryReport("Cancelled Orders", "cancelled"),
  ],
};

// Report > Accounting Reports: the voucher registers (receipt, payment, journal, contra).
const accountingReports: SidebarItem = {
  name: "Accounting Reports",
  path: "#",
  permission: "VOUCHER_REGISTER",
  children: [
    { name: "Receipt Report", path: "/report/receipt-report", permission: "RECEIPT" },
    { name: "Payment Report", path: "/report/payment-report", permission: "PAYMENT" },
    { name: "Journal Report", path: "/report/journal-report", permission: "JOURNAL" },
    { name: "Contra Report", path: "/report/contra-report", permission: "JOURNAL" },
  ],
};

// Report > Books: day book, cash book and bank book, in a category of their own.
const bookReports: SidebarItem = {
  name: "Books",
  path: "#",
  permission: "REPORT",
  children: [
    { name: "Day Book", path: "/report/day-book", permission: "DAY_BOOK_REPORT" },
    { name: "Cash Book", path: "/report/cash-book", permission: "CASH_BOOK_REPORT" },
    { name: "Bank Book", path: "/report/bank-book", permission: "BANK_BOOK_REPORT" },
  ],
};

const laundrySettings: SidebarItem =
  { name: "Laundry Settings", path: "/laundry/settings", permission: "LAUNDRY_SETTINGS", requiresCategory: LAUNDRY };

export const laundrySidebarConfig: Record<string, SidebarItem[]> = {
  admin: [
    { name: "Dashboard", icon: LayoutDashboard, path: "/dashboard", permission: "DASHBOARD" },
    laundryWork,
    laundryMasters,
    {
      name: "Accounting",
      icon: Calculator,
      path: "#",
      children: [
        { name: "Payment", path: "/accounting/payment", permission: "PAYMENT" },
        { name: "Receipt", path: "/accounting/receipt", permission: "RECEIPT" },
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
        { name: "Payment Modes", path: "/creation/payment-mode", permission: "BANK" },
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
        accountingReports,
        bookReports,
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
        laundrySettings,
        { name: "Dashboard Shortcuts", path: "/settings/dashboard-shortcuts", permission: "DASHBOARD" },
        { name: "Print", path: "/settings/print", permission: "SETTINGS" },
        { name: "Plan & Billing", path: "/settings/billing", alwaysVisible: true },
      ],
    },
  ],
  // Staff (spec section 4.2): Laundry pages only -- no existing Customer, Receipt,
  // accounting, creation or ledger pages (they show tenant-wide balances).
  // Masters and Laundry Settings appear only for staff who hold those permissions
  // (a group with no visible child is hidden).
  user: [
    { name: "Dashboard", icon: LayoutDashboard, path: "/dashboard", permission: "DASHBOARD" },
    laundryWork,
    laundryMasters,
    { ...laundryReports, icon: BarChart3 },
    { name: "Settings", icon: Settings, path: "#", children: [laundrySettings] },
  ],
};
