import {
  Users,
  FileText,
  Package,
  ShieldCheck,
  Settings,
  IndianRupee,
  ShoppingCart,
  AlertTriangle,
  Activity,
  BarChart3,
  Receipt,
  RotateCcw,
  Undo2,
} from "lucide-react";

export type Role =
  | "user"
  | "admin"
  | "super_user"
  | "super_admin";

export const dashboardConfig = {
  // =========================================
  // USER
  // =========================================
  user: {
 actions: [
  {
    title: "POS",
    icon: ShoppingCart,
  },
  {
    title: "Billing",
    icon: Receipt,
  },
  {
    title: "Purchase",
    icon: Package,
  },
  {
    title: "Sales Return",
    icon: RotateCcw,
  },
  {
    title: "Purchase Return",
    icon: Undo2,
  },
],
    stats: [
      {
        title: "Today Sales",
        value: "12,450.00",
      },
      {
        title: "Today Purchase",
        value: "8,320.00",
      },
      {
        title: "Today Receipts",
        value: "0.00",
      },
      {
        title: "Today Payments",
        value: "0.00",
      },
    ],
  },

  // =========================================
  // ADMIN
  // =========================================
  admin: {
actions: [
  {
    title: "Users",
    icon: Users,
  },
  {
    title: "Reports",
    icon: FileText,
  },
  {
    title: "Billing",
    icon: IndianRupee,
  },
  {
    title: "Inventory",
    icon: Package,
  },
  {
    title: "Roles",
    icon: ShieldCheck,
  },
  {
    title: "Activities",
    icon: Activity,
  },
  {
    title: "Analytics",
    icon: BarChart3,
  },
],

    stats: [
      {
        title: "Total Sales",
        value: "1,24,500",
        icon: IndianRupee,
        color: "bg-blue-500",
      },
      {
        title: "Total Purchase",
        value: "82,300",
        icon: ShoppingCart,
        color: "bg-orange-500",
      },
      {
        title: "Active Users",
        value: "120",
        icon: Users,
        color: "bg-green-500",
      },
      {
        title: "Pending Orders",
        value: "18",
        icon: AlertTriangle,
        color: "bg-red-500",
      },
    ],
  },

  // =========================================
  // SUPER USER
  // =========================================
  super_user: {
    actions: ["POS", "Billing", "Reports"],

    stats: [
      {
        title: "Branch Sales",
        value: "45,000",
      },
      {
        title: "Branch Purchase",
        value: "32,000",
      },
    ],
  },

  // =========================================
  // SUPER ADMIN
  // =========================================
  super_admin: {
    actions: [
      {
        title: "All Reports",
        icon: FileText,
        color: "bg-blue-600",
      },
      {
        title: "System Settings",
        icon: Settings,
        color: "bg-gray-700",
      },
      {
        title: "Users",
        icon: Users,
        color: "bg-green-600",
      },
      {
        title: "Audit",
        icon: ShieldCheck,
        color: "bg-red-500",
      },
    ],

    stats: [
      {
        title: "Global Sales",
        value: "5,00,000",
        icon: IndianRupee,
        color: "bg-blue-500",
      },
      {
        title: "Total Users",
        value: "1200",
        icon: Users,
        color: "bg-purple-500",
      },
    ],
  },
};