import {
  LayoutDashboard,
  Users,
  BarChart3,
  Settings,
  FileText,
  PlusSquare,
  Package,
  Building2,
  CreditCard,
  Ticket,

} from "lucide-react";
import type { SidebarItem } from "../types/sidebar";


export const sidebarConfig: Record<string, SidebarItem[]> = {
  administrator: [
    { name: "Dashboard", icon: LayoutDashboard, path: "/dashboard" },
    { name: "Super Admin", icon: Users, path: "/superAdmin" },
    { name: "Reports", icon: BarChart3, path: "/A_reports" },
    {
      name: "Plans",
      icon: CreditCard,
      path: "/A_plans",
    },
    {
      name: "Requests",
      icon: Ticket,
      path: "/adminRequests",
    },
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
      icon: Users,
      path: "/admins",
    },

    {
      name: "Companies",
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
    },

    // ======================================================
    // BILLING  (USER ALL ACTIVITIES)
    // ======================================================
    {
      name: "Billing",
      icon: FileText,
      path: "#",
      children: [
        { name: "POS", path: "/billing/pos" },
        { name: "Billing", path: "/billing" },
        { name: "Transaction History", path: "/billing/history" },
        { name: "Sales Return", path: "/billing/return" },
        { name: "Quotation", path: "/billing/quotation" },
        { name: "Sales Order", path: "/billing/order" },
        { name: "Delivery Note", path: "/billing/delivery" },
        { name: "Proforma Invoice", path: "/billing/proforma" },
        { name: "Ledger Fund", path: "/billing/ledger" },
        { name: "Credit Note", path: "/billing/credit-note" },
      ],
    },

    // ======================================================
    // INVENTORY  (USER ALL ACTIVITIES)
    // ======================================================
    {
      name: "Inventory",
      icon: Package,
      path: "#",
      children: [
        { name: "Item", path: "/inventory/add-product" },
        { name: "Stock", path: "/inventory/stock" },
        { name: "Purchase", path: "/inventory/purchase" },
        { name: "Purchase Return", path: "/inventory/purchase-return" },
        { name: "Purchase Order", path: "/inventory/purchase-order" },
        { name: "Purchase History", path: "/inventory/purchase-history" },
        { name: "Debit Note", path: "/inventory/debit-note" },

      ],
    },

    // ======================================================
    // CREATION  (USER ALL ACTIVITIES)
    // ======================================================
    {
      name: "Creation",
      icon: PlusSquare,
      path: "#",
      children: [
        { name: "Users", path: "/creation/users" },
        { name: "Branch", path: "/creation/branch" },
        { name: "Customer", path: "/creation/customer" },
        { name: "Supplier", path: "/creation/supplier" },
        { name: "Unit", path: "/creation/unit" },
        { name: "Category", path: "/creation/category" },
        { name: "Ledger", path: "/creation/ledger" },
        { name: "Bank", path: "/creation/bank" },
        { name: "Employee", path: "/creation/employee" },
        { name: "Vehicle", path: "/creation/vehicle" },
        { name: "Warehouse", path: "/creation/warehouse" },
        { name: "Countries", path: "/creation/countries" },
        { name: "Departments", path: "/creation/departments" },
        { name: "Account Groups", path: "/creation/account-groups" },
      ],
    },

    // ======================================================
    // REPORTS  (USER ALL ACTIVITIES)
    // ======================================================
    {
      name: "Report",
      icon: BarChart3,
      path: "#",
      children: [
        {
          name: "Purchase",
          path: "#",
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
          children: [
            {
              name: "Profit & Loss",
              path: "/report/profit-loss",
            },
            {
              name: "Balance Sheet",
              path: "/report/balance-sheet",
            },
          ],
        },

        { name: "Stock Report", path: "/report/stock-report" },
        { name: "Tax Report", path: "/report/tax-report" },
        { name: "Ledger Report", path: "/report/ledger-report" },

        // EXTRA ADMIN REPORTS
        { name: "User Activity Report", path: "/report/user-activity" },
        { name: "Audit Report", path: "/report/audit-report" },
        { name: "Branch Report", path: "/report/branch-report" },
      ],
    },


    // ======================================================
    // SYSTEM SETTINGS
    // ======================================================
    {
      name: "Settings",
      icon: Settings,
      path: "#",
      children: [
        { name: "Company Settings", path: "/admin/settings/company" },
        { name: "Tax Settings", path: "/admin/settings/tax" },
        { name: "Backup", path: "/admin/settings/backup" },
        { name: "Security", path: "/admin/settings/security" },
      ],
    },
  ],

  user: [
    { name: "Dashboard", icon: LayoutDashboard, path: "/dashboard" },

    {
      name: "Billing", icon: FileText, path: "#",
      children: [
        { name: "POS", path: "/billing/pos" },
        { name: "Billing", path: "/billing" },
        { name: "Transaction History", path: "/billing/history" },
        { name: "Sales Return", path: "/billing/return" },
        { name: "Quotation", path: "/billing/quotation" },
        { name: "Sales Order", path: "/billing/order" },
        { name: "Delivery Note", path: "/billing/delivery" },
        { name: "Proforma Invoice", path: "/billing/proforma" },
        { name: "Ledger Fund", path: "/billing/ledger" },
        { name: "Credit Note", path: "/billing/credit-note" },
      ],
    },

    {
      name: "Inventory",
      icon: Package,
      path: "#",
      children: [
        { name: "Item", path: "/inventory/add-product" },
        { name: "Stock", path: "/inventory/stock" },
        { name: "Purchase", path: "/inventory/purchase" },
        { name: "Purchase Return", path: "/inventory/purchase-return" },
        { name: "Purchase Order", path: "/inventory/purchase-order" },
        { name: "Purchase History", path: "/inventory/purchase-history" },
        { name: "Debit Note", path: "/inventory/debit-note" },
      ],
    },

    {
      name: "Creation",
      icon: PlusSquare, // or any icon you use
      path: "#",
      children: [

        { name: "Branch", path: "/creation/branch" },
        { name: "Customer", path: "/creation/customer" },
        { name: "Supplier", path: "/creation/supplier" },
        { name: "Unit", path: "/creation/unit" },
        { name: "Category", path: "/creation/category" },
        { name: "Ledger", path: "/creation/ledger" },
        { name: "Bank", path: "/creation/bank" },
        { name: "Employee", path: "/creation/employee" },
        { name: "Vehicle", path: "/creation/vehicle" },
        { name: "Warehouse", path: "/creation/warehouse" },
        { name: "Countries", path: "/creation/countries" },
        { name: "Departments", path: "/creation/departments" },
        { name: "Account Groups", path: "/creation/account-groups" },
      ],
    },
    {
      name: "Report",
      icon: BarChart3, // use your icon
      path: "#",
      children: [
        {
          name: "Purchase ",
          path: "#",
          children: [
            { name: "Purchase Report", path: "/report/purchase-report" },
            { name: "Purchase Return Report", path: "/report/purchase-return-report" },
          ],
        },
        {
          name: "Sales ",
          path: "#",
          children: [
            { name: "Sales Report", path: "/report/sales-report" },
            { name: "Sales Return Report", path: "/report/sales-return-report" },
          ],
        },
        { name: "Stock Report", path: "/report/stock-report" },
        { name: "Tax Report", path: "/report/tax-report" },
        { name: "Ledger Report", path: "/report/ledger-report" },
        {
          name: "Final Report",
          path: "#",
          children: [
            { name: "Profit & Loss", path: "/report/profit-loss" },
            { name: "Balance Sheet", path: "/report/balance-sheet" },
          ],
        },
      ],
    },
    { name: "Settings", icon: Settings, path: "/SettingsPage" },
  ],
};