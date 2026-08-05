import {
  LayoutDashboard,
  Users,
  BarChart3,
  Settings,
  FileText,
  PlusSquare,
  Package,
  Building2,
  Ticket,
  WalletCards,
} from "lucide-react";

import type { SidebarItem } from "../types/sidebar";

export const sidebarConfig: Record<string, SidebarItem[]> = {
  administrator: [
    { name: "Dashboard", icon: LayoutDashboard, path: "/dashboard" },
    { name: "Super Admin", icon: Users, path: "/superAdmin" },

    {
      name: "Requests",
      icon: Ticket,
      path: "/adminRequests",
    },
    { name: "Reports", icon: BarChart3, path: "/A_reports" },

    { name: "Settings", icon: Settings, path: "/A_SettingsPage" },
  ],

  superAdmin: [
    {
      name: "Dashboard",
      icon: LayoutDashboard,
      path: "/dashboard",
    },

    {
      name: "Admins",
      icon: Building2,
      path: "/companies",
    },

    {
      name: "Reports",
      icon: FileText,
      path: "/reports",
    },

    {
      name: "Settings",
      icon: Settings,
      path: "/SA_SettingsPage",
    },
  ],

  admin: [
    // ======================================================
    // DASHBOARD
    // ======================================================
    {
      name: "Dashboard",
      icon: LayoutDashboard,
      path: "/dashboard",
      permission: "DASHBOARD",
    },

    // ======================================================
    // BILLING  (USER ALL ACTIVITIES)
    // ======================================================
    {
      name: "Billing",
      icon: FileText,
      path: "#",
      permission: "BILLING",
      children: [
        { name: "POS", path: "/billing/pos", permission: "POS" },
        { name: "Billing", path: "/billing", permission: "BILLING" },
        {
          name: "Transaction Report",
          path: "/billing/transaction-report",
          permission: "TRANSACTION_HISTORY",
        },
        {
          name: "Sales Return",
          path: "/billing/return",
          permission: "SALES_RETURN",
        },
        {
          name: "Quotation",
          path: "/billing/quotation",
          permission: "QUOTATION",
        },
        {
          name: "Sales Order",
          path: "/billing/order",
          permission: "SALES_ORDER",
        },
        {
          name: "Delivery Note",
          path: "/billing/delivery",
          permission: "DELIVERY_NOTE",
        },
        {
          name: "Proforma Invoice",
          path: "/billing/proforma",
          permission: "PROFORMA_INVOICE",
        },
        {
          name: "Ledger Fund",
          path: "/billing/ledger",
          permission: "LEDGER_FUND",
        },
        {
          name: "Credit Note",
          path: "/billing/credit-note",
          permission: "CREDIT_NOTE",
        },
        {
          name: "KOT Master",
          path: "#",
          permission: "BILLING",
          children: [
            {
              name: "KOT",
              path: "/billing/kot/new",
              permission: "BILLING",
            },
            {
              name: "Order Type",
              path: "/billing/kot-masters/order-type",
              permission: "BILLING",
            },
            {
              name: "KOT List",
              path: "/billing/kot-masters/kot-list",
              permission: "BILLING",
            },
            {
              name: "Kitchen Master",
              path: "/billing/kot-masters/kitchens",
              permission: "BILLING",
            },
            {
              name: "Floor Master",
              path: "/billing/kot-masters/floors",
              permission: "BILLING",
            },
            {
              name: "Section Master",
              path: "/billing/kot-masters/sections",
              permission: "BILLING",
            },
            {
              name: "Table Master",
              path: "/billing/kot-masters/tables",
              permission: "BILLING",
            },
            {
              name: "Chair Master",
              path: "/billing/kot-masters/chairs",
              permission: "BILLING",
            },
            {
              name: "Preparation Message Master",
              path: "/billing/kot-masters/preparation-message",
              permission: "BILLING",
            },
          ],
        },
      ],
    },

    // ======================================================
    // INVENTORY  (USER ALL ACTIVITIES)
    // ======================================================
    {
      name: "Inventory",
      icon: Package,
      path: "#",
      permission: "INVENTORY",
      children: [
        { name: "Item", path: "/inventory/add-product", permission: "ITEM" },
        { name: "Stock", path: "/inventory/stock", permission: "STOCK" },
        {
          name: "Purchase",
          path: "/inventory/purchase",
          permission: "PURCHASE",
        },
        {
          name: "Purchase Return",
          path: "/inventory/purchase-return",
          permission: "PURCHASE_RETURN",
        },
        {
          name: "Purchase Order",
          path: "/inventory/purchase-order",
          permission: "PURCHASE_ORDER",
        },
        {
          name: "Purchase Report",
          path: "/inventory/purchase-report",
          permission: "PURCHASE_REPORT",
        },
        {
          name: "Debit Note",
          path: "/inventory/debit-note",
          permission: "DEBIT_NOTE",
        },
      ],
    },

    // ======================================================
    // ACCOUNTING
    // ======================================================
    {
      name: "Accounting",
      icon: WalletCards,
      path: "#",
      children: [
        {
          name: "Payment",
          path: "/accounting/payment",
        },
        {
          name: "Receipt",
          path: "/accounting/receipt",
        },
      ],
    },

    // ======================================================
    // CREATION  (USER ALL ACTIVITIES)
    // ======================================================
    {
      name: "Creation",
      icon: PlusSquare,
      path: "#",
      permission: "CREATION",
      children: [
        { name: "Users", path: "/creation/users", permission: "USERS" },
        { name: "Branch", path: "/creation/branch", permission: "BRANCH" },
        {
          name: "Customer",
          path: "/creation/customer",
          permission: "CUSTOMER",
        },
        {
          name: "Supplier",
          path: "/creation/supplier",
          permission: "SUPPLIER",
        },
        { name: "Unit", path: "/creation/unit", permission: "UNIT" },
        {
          name: "Category",
          path: "/creation/category",
          permission: "CATEGORY",
        },
        { name: "Ledger", path: "/creation/ledger", permission: "LEDGER" },
        {
          name: "Tax Model",
          path: "/creation/tax-model",
          permission: "TAX_MASTER",
        },
        { name: "Tax", path: "/creation/tax", permission: "TAX_MASTER" },
        { name: "Bank", path: "/creation/bank", permission: "BANK" },
        {
          name: "Employee",
          path: "/creation/employee",
          permission: "EMPLOYEE",
        },
        { name: "Vehicle", path: "/creation/vehicle", permission: "VEHICLE" },
        {
          name: "Stock Location",
          path: "/creation/stock-location",
          permission: "STOCK_LOCATION",
        },
        { name: "Counter", path: "/creation/counter", permission: "COUNTRIES" },
        {
          name: "Departments",
          path: "/creation/departments",
          permission: "DEPARTMENTS",
        },
        {
          name: "Account Groups",
          path: "/creation/account-groups",
          permission: "ACCOUNT_GROUPS",
        },
      ],
    },

    // ======================================================
    // REPORTS  (USER ALL ACTIVITIES)
    // ======================================================
    {
      name: "Report",
      icon: BarChart3,
      path: "#",
      permission: "REPORT",
      children: [
        {
          name: "Purchase",
          path: "#",
          permission: "PURCHASE_REPORT",
          children: [
            {
              name: "Purchase Report",
              path: "/report/purchase-report",
            },
            {
              name: "Purchase Return Report",
              path: "/report/purchase-return-report",
            },
          ],
        },

        {
          name: "Sales",
          path: "#",
          permission: "SALES_REPORT",
          children: [
            {
              name: "Sales Report",
              path: "/report/sales-report",
            },
            {
              name: "Sales Return Report",
              path: "/report/sales-return-report",
            },
          ],
        },

        {
          name: "Final Report",
          path: "#",
          permission: "FINAL_REPORT",
          children: [
            {
              name: "Profit & Loss",
              path: "/report/profit-loss-report",
            },
            {
              name: "Balance Sheet",
              path: "/report/balance-sheet-report",
            },
          ],
        },

        {
          name: "Stock Report",
          path: "/report/stock-report",
          permission: "STOCK_REPORT",
        },
        {
          name: "Tax Report",
          path: "/report/tax-report",
          permission: "TAX_REPORT",
        },
        {
          name: "Tax Summary Report",
          path: "/report/tax-summary-report",
          permission: "TAX_SUMMARY_REPORT",
        },
        {
          name: "Ledger Report",
          path: "/report/ledger-report",
          permission: "LEDGER_REPORT",
        },

        // EXTRA ADMIN REPORTS
        {
          name: "User Activity Report",
          path: "/report/user-activity",
          permission: "USER_ACTIVITY_REPORT",
        },
        {
          name: "Audit Report",
          path: "/report/audit-report",
          permission: "AUDIT_REPORT",
        },
        {
          name: "Branch Report",
          path: "/report/branch-report",
          permission: "BRANCH_REPORT",
        },
        {
          name: "Day Book Report",
          path: "/report/day-book",
          permission: "DAY_BOOK_REPORT",
        },
        {
          name: "Cash Book Report",
          path: "/report/cash-book",
          permission: "CASH_BOOK_REPORT",
        },
        {
          name: "Bank Book Report",
          path: "/report/bank-book",
          permission: "BANK_BOOK_REPORT",
        },
        {
          name: "KOT Report",
          path: "/report/kot-report",
          permission: "SALES_REPORT",
        },
      ],
    },

    // ======================================================
    // SYSTEM SETTINGS
    // ======================================================
    {
      name: "Settings",
      icon: Settings,
      path: "#",
      permission: "SYSTEM_SETTINGS",
      children: [
        {
          name: "Company Settings",
          path: "/admin/settings/company",
          permission: "COMPANY_SETTINGS",
        },
        {
          name: "Tax Settings",
          path: "/admin/settings/tax",
          permission: "TAX_SETTINGS",
        },
        {
          name: "Backup",
          path: "/admin/settings/backup",
          permission: "BACKUP",
        },
        {
          name: "Security",
          path: "/admin/settings/security",
          permission: "SECURITY",
        },
        { name: "Print", path: "/settings/print", permission: "SETTINGS" },
      ],
    },
  ],

  user: [
    {
      name: "Dashboard",
      icon: LayoutDashboard,
      path: "/dashboard",
      permission: "DASHBOARD",
    },

    {
      name: "Billing",
      icon: FileText,
      path: "#",
      permission: "BILLING",
      children: [
        { name: "POS", path: "/billing/pos", permission: "POS" },
        { name: "Billing", path: "/billing", permission: "BILLING" },
        {
          name: "Transaction Report",
          path: "/billing/transaction-report",
          permission: "TRANSACTION_HISTORY",
        },
        {
          name: "Sales Return",
          path: "/billing/return",
          permission: "SALES_RETURN",
        },
        {
          name: "Quotation",
          path: "/billing/quotation",
          permission: "QUOTATION",
        },
        {
          name: "Sales Order",
          path: "/billing/order",
          permission: "SALES_ORDER",
        },
        {
          name: "Delivery Note",
          path: "/billing/delivery",
          permission: "DELIVERY_NOTE",
        },
        {
          name: "Proforma Invoice",
          path: "/billing/proforma",
          permission: "PROFORMA_INVOICE",
        },
        {
          name: "Ledger Fund",
          path: "/billing/ledger",
          permission: "LEDGER_FUND",
        },
        {
          name: "Credit Note",
          path: "/billing/credit-note",
          permission: "CREDIT_NOTE",
        },
        {
          name: "KOT Master",
          path: "#",
          permission: "BILLING",
          children: [
            {
              name: "KOT",
              path: "/billing/kot/new",
              permission: "BILLING",
            },
            {
              name: "Order Type",
              path: "/billing/kot-masters/order-type",
              permission: "BILLING",
            },
            {
              name: "KOT List",
              path: "/billing/kot-masters/kot-list",
              permission: "BILLING",
            },
            {
              name: "Kitchen Master",
              path: "/billing/kot-masters/kitchens",
              permission: "BILLING",
            },
            {
              name: "Floor Master",
              path: "/billing/kot-masters/floors",
              permission: "BILLING",
            },
            {
              name: "Section Master",
              path: "/billing/kot-masters/sections",
              permission: "BILLING",
            },
            {
              name: "Table Master",
              path: "/billing/kot-masters/tables",
              permission: "BILLING",
            },
            {
              name: "Chair Master",
              path: "/billing/kot-masters/chairs",
              permission: "BILLING",
            },
            {
              name: "Preparation Message Master",
              path: "/billing/kot-masters/preparation-message",
              permission: "BILLING",
            },
          ],
        },
      ],
    },

    {
      name: "Inventory",
      icon: Package,
      path: "#",
      permission: "INVENTORY",
      children: [
        { name: "Item", path: "/inventory/add-product", permission: "ITEM" },
        { name: "Stock", path: "/inventory/stock", permission: "STOCK" },
        {
          name: "Purchase",
          path: "/inventory/purchase",
          permission: "PURCHASE",
        },
        {
          name: "Purchase Return",
          path: "/inventory/purchase-return",
          permission: "PURCHASE_RETURN",
        },
        {
          name: "Purchase Order",
          path: "/inventory/purchase-order",
          permission: "PURCHASE_ORDER",
        },
        {
          name: "Purchase Report",
          path: "/inventory/purchase-report",
          permission: "PURCHASE_REPORT",
        },
        {
          name: "Debit Note",
          path: "/inventory/debit-note",
          permission: "DEBIT_NOTE",
        },
      ],
    },

    // ======================================================
    // ACCOUNTING
    // ======================================================
    {
      name: "Accounting",
      icon: WalletCards,
      path: "#",
      children: [
        {
          name: "Payment",
          path: "/accounting/payment",
        },
        {
          name: "Receipt",
          path: "/accounting/receipt",
        },
      ],
    },

    {
      name: "Creation",
      icon: PlusSquare, // or any icon you use
      path: "#",
      permission: "CREATION",
      children: [
        {
          name: "Customer",
          path: "/creation/customer",
          permission: "CUSTOMER",
        },
        {
          name: "Supplier",
          path: "/creation/supplier",
          permission: "SUPPLIER",
        },
        { name: "Unit", path: "/creation/unit", permission: "UNIT" },
        {
          name: "Category",
          path: "/creation/category",
          permission: "CATEGORY",
        },
        { name: "Ledger", path: "/creation/ledger", permission: "LEDGER" },
        {
          name: "Tax Model",
          path: "/creation/tax-model",
          permission: "TAX_MASTER",
        },
        { name: "Tax", path: "/creation/tax", permission: "TAX_MASTER" },
        { name: "Bank", path: "/creation/bank", permission: "BANK" },
        {
          name: "Employee",
          path: "/creation/employee",
          permission: "EMPLOYEE",
        },
        { name: "Vehicle", path: "/creation/vehicle", permission: "VEHICLE" },
        {
          name: "Stock Location",
          path: "/creation/stock-location",
          permission: "STOCK_LOCATION",
        },
        {
          name: "Counter",
          path: "/creation/counter",
          permission: "COUNTRIES",
        },
        {
          name: "Departments",
          path: "/creation/departments",
          permission: "DEPARTMENTS",
        },
        {
          name: "Account Groups",
          path: "/creation/account-groups",
          permission: "ACCOUNT_GROUPS",
        },
      ],
    },
    {
      name: "Report",
      icon: BarChart3, // use your icon
      path: "#",
      permission: "REPORT",
      children: [
        {
          name: "Purchase",
          path: "#",
          children: [
            {
              name: "Purchase Report",
              path: "/report/purchase-report",
              permission: "PURCHASE_REPORT",
            },
            {
              name: "Purchase Return Report",
              path: "/report/purchase-return-report",
              permission: "PURCHASE_RETURN_REPORT",
            },
          ],
        },
        {
          name: "Sales",
          path: "#",
          children: [
            {
              name: "Sales Report",
              path: "/report/sales-report",
              permission: "SALES_REPORT",
            },
            {
              name: "Sales Return Report",
              path: "/report/sales-return-report",
              permission: "SALES_RETURN_REPORT",
            },
          ],
        },
        {
          name: "Stock Report",
          path: "/report/stock-report",
          permission: "STOCK_REPORT",
        },
        {
          name: "Tax Report",
          path: "/report/tax-report",
          permission: "TAX_REPORT",
        },
        {
          name: "Tax Summary Report",
          path: "/report/tax-summary-report",
          permission: "TAX_SUMMARY_REPORT",
        },
        {
          name: "Ledger Report",
          path: "/report/ledger-report",
          permission: "LEDGER_REPORT",
        },
        {
          name: "User Activity Report",
          path: "/report/user-activity",
          permission: "USER_ACTIVITY_REPORT",
        },
        {
          name: "Audit Report",
          path: "/report/audit-report",
          permission: "AUDIT_REPORT",
        },
        {
          name: "Branch Report",
          path: "/report/branch-report",
          permission: "BRANCH_REPORT",
        },
        {
          name: "Day Book Report",
          path: "/report/day-book",
          permission: "DAY_BOOK_REPORT",
        },
        {
          name: "Cash Book Report",
          path: "/report/cash-book",
          permission: "CASH_BOOK_REPORT",
        },
        {
          name: "Bank Book Report",
          path: "/report/bank-book",
          permission: "BANK_BOOK_REPORT",
        },
        {
          name: "Final Report",
          path: "#",
          children: [
            {
              name: "Profit & Loss",
              path: "/report/profit-loss-report",
              permission: "PROFIT_LOSS_REPORT",
            },
            {
              name: "Balance Sheet",
              path: "/report/balance-sheet-report",
              permission: "BALANCE_SHEET_REPORT",
            },
          ],
        },
        {
          name: "KOT Report",
          path: "/report/kot-report",
          permission: "SALES_REPORT",
        },
      ],
    },
    {
      name: "Settings",
      icon: Settings,
      path: "/SettingsPage",
      permission: "SETTINGS",
    },
  ],
};
