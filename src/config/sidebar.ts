import {
  LayoutDashboard,
  Users,
  BarChart3,
  Settings,
  FileText,
  PlusSquare,
  Boxes,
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

  { name: "Billing",icon: FileText,path: "#",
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
    { name: "Credit Note", path: "/user/billing/credit" },
  ],
},

  { name: "Inventory", icon: Boxes, path: "#" },
  { name: "Creation", icon: PlusSquare, path: "/user/creation" },
  { name: "Report", icon: BarChart3, path: "/user/report" },
  { name: "Settings", icon: Settings, path: "/user/settings" },
],
};