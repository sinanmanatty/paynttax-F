import {
  LayoutDashboard,
  Users,
  BarChart3,
  Settings,
  FileText,
  PlusSquare,
  Boxes,
  Package,       // main inventory icon

} from "lucide-react";
import type { SidebarItem } from "../types/sidebar";


export const sidebarConfig: Record<string, SidebarItem[]> = {
  "super-admin": [
    { name: "Dashboard", icon: LayoutDashboard, path: "/super-admin" },
    { name: "Super Users", icon: Users, path: "/super-admin/super-users" },
    { name: "Reports", icon: BarChart3, path: "/super-admin/reports" },
    { name: "Settings", icon: Settings, path: "/super-admin/settings" },
  ],

  "super-user": [
    { name: "Dashboard", icon: LayoutDashboard, path: "/super-user" },
    { name: "Admins", icon: Users, path: "/super-user/admins" },
  ],

  admin: [
    { name: "Dashboard", icon: LayoutDashboard, path: "/admin" },
    { name: "Users", icon: Users, path: "/admin/users" },
    { name: "Billing", icon: FileText, path: "/admin/billing" },
    { name: "Inventory", icon: Boxes, path: "/admin/inventory" },
    { name: "Reports", icon: BarChart3, path: "/admin/reports" },
  ],

  user: [
    { name: "Dashboard", icon: LayoutDashboard, path: "/user" },

    {
      name: "Billing", icon: FileText, path: "#",
      children: [
        { name: "POS", path: "/user/billing/pos" },
        { name: "Billing", path: "/user/billing" },
        { name: "Transaction History", path: "/user/billing/history" },
        { name: "Sales Return", path: "/user/billing/return" },
        { name: "Quotation", path: "/user/billing/quotation" },
        { name: "Sales Order", path: "/user/billing/order" },
        { name: "Delivery Note", path: "/user/billing/delivery" },
        { name: "Proforma Invoice", path: "/user/billing/proforma" },
        { name: "Ledger Fund", path: "/user/billing/ledger" },
        { name: "Credit Note", path: "/user/billing/credit-note" },
      ],
    },

    {
      name: "Inventory",
      icon: Package,
      path: "#",
      children: [
        { name: "Item", path: "/user/inventory/add-product" },
        { name: "Stock", path: "/user/inventory/stock" },
        { name: "Purchase", path: "/user/inventory/purchase" },
        { name: "Purchase Return", path: "/user/inventory/purchase-return" },
        { name: "Purchase Order", path: "/user/inventory/purchase-order" },
        { name: "Purchase History", path: "/user/inventory/purchase-history" },
        { name: "Debit Note", path: "/user/inventory/debit-note" },
      ],
    },

    {
      name: "Creation",
      icon: PlusSquare, // or any icon you use
      path: "#",
      children: [
        { name: "Branch", path: "/user/creation/branch" },
        { name: "Customer", path: "/user/creation/customer" },
        { name: "Supplier", path: "/user/creation/supplier" },
        { name: "Unit", path: "/user/creation/unit" },
        { name: "Category", path: "/user/creation/category" },
        { name: "Ledger", path: "/user/creation/ledger" },
        { name: "Bank", path: "/user/creation/bank" },
        { name: "Employee", path: "/user/creation/employee" },
        { name: "Vehicle", path: "/user/creation/vehicle" },
        { name: "Warehouse", path: "/user/creation/warehouse" },
        { name: "Countries", path: "/user/creation/countries" },
        { name: "Departments", path: "/user/creation/departments" },
        { name: "Account Groups", path: "/user/creation/account-groups" },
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
            { name: "Purchase Report", path: "/user/report/purchase-report" },
            { name: "Purchase Return Report", path: "/user/report/purchase-return-report" },
          ],
        },
        {
          name: "Sales ",
          path: "#",
          children: [
            { name: "Sales Report", path: "/user/report/sales-report" },
            { name: "Sales Return Report", path: "/user/report/sales-return-report" },
          ],
        },
        { name: "Stock Report", path: "/user/report/stock-report" },
        { name: "Tax Report", path: "/user/report/tax-report" },
        { name: "Ledger Report", path: "/user/report/ledger-report" },
        {
          name: "Final Report",
          path: "#",
          children: [
            { name: "Profit & Loss", path: "/user/report/profit-loss" },
            { name: "Balance Sheet", path: "/user/report/balance-sheet" },
          ],
        },
      ],
    },
    { name: "Settings", icon: Settings, path: "/user/settings" },
  ],
};