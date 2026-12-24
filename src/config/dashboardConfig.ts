// config/dashboardConfig.ts

import {
  Users,
  Package,
  ShoppingCart,
  Receipt,
  RotateCcw,
  Undo2,
  Building2,
  UserPlus,
  ChefHat,
  UtensilsCrossed,
} from "lucide-react";

export type Role = "user" | "admin" | "superAdmin" | "administrator";

export type StatItem = {
  title: string;
  value: string;
  change?: string;
  trend?: "up" | "down";
};

export type OverviewItem = {
  label: string;
  value: string;
  color: string;
};

export type DashboardRoleConfig = {
  actions: ({ title: string; icon?: any; color?: string } | string)[];
  stats: StatItem[];
  overviewTitle: string;
  overviewItems: OverviewItem[];
  tableType?: "transaction" | "admin" | "superAdmin";
};

export const dashboardConfig: Record<Role, DashboardRoleConfig> = {
  // =========================================
  // USER
  // =========================================
  user: {
    actions: [
      { title: "POS", icon: ShoppingCart },
      { title: "Kitchen Display", icon: ChefHat },
      { title: "Waiter Screen", icon: UtensilsCrossed },
      { title: "Sales", icon: Receipt },
      { title: "Purchase", icon: Package },
      { title: "Sales Return", icon: RotateCcw },
      { title: "Purchase Return", icon: Undo2 },
    ],
    stats: [
      { title: "Today Sales", value: "12,450.00", change: "+8%", trend: "up" },
      {
        title: "Today Purchase",
        value: "8,320.00",
        change: "+3%",
        trend: "up",
      },
      { title: "Today Receipts", value: "0.00", change: "0%", trend: "up" },
      { title: "Today Payments", value: "0.00", change: "0%", trend: "up" },
    ],
    overviewTitle: "Daily Summary",
    overviewItems: [
      { label: "Open Invoices", value: "7 Invoices", color: "text-blue-600" },
      { label: "Low Stock Alerts", value: "5 Items", color: "text-red-500" },
      {
        label: "Pending Returns",
        value: "2 Returns",
        color: "text-orange-500",
      },
      {
        label: "Today's Customers",
        value: "34 Visits",
        color: "text-green-600",
      },
      { label: "Cash in Hand", value: "AED 4,200", color: "text-purple-500" },
    ],
    tableType: "transaction",
  },

  // =========================================
  // ADMIN
  // =========================================
  admin: {
    actions: [
      { title: "POS", icon: ShoppingCart },
      { title: "Kitchen Display", icon: ChefHat },
      { title: "Waiter Screen", icon: UtensilsCrossed },
      { title: "Sales", icon: Receipt },
      { title: "Purchase", icon: Package },
      { title: "Sales Return", icon: RotateCcw },
      { title: "Purchase Return", icon: Undo2 },
      { title: "Users", icon: Users },
    ],
    stats: [
      { title: "Total Sales", value: "1,24,500", change: "+12%", trend: "up" },
      { title: "Total Purchase", value: "82,300", change: "+5%", trend: "up" },
      { title: "Active Users", value: "120", change: "+3%", trend: "up" },
      { title: "Pending Orders", value: "18", change: "-2%", trend: "down" },
    ],
    overviewTitle: "System Overview",
    overviewItems: [
      { label: "Active Users", value: "18 Online", color: "text-green-600" },
      { label: "Pending Orders", value: "26 Orders", color: "text-orange-500" },
      { label: "Low Stock Products", value: "12 Items", color: "text-red-500" },
      {
        label: "Reports Generated",
        value: "48 Reports",
        color: "text-blue-500",
      },
      {
        label: "Total Branches",
        value: "3 Branches",
        color: "text-purple-500",
      },
    ],
    tableType: "transaction",
  },

  // =========================================
  // SUPER ADMIN
  // =========================================
  superAdmin: {
    actions: [
      { title: "Create Admin", icon: UserPlus },
      { title: "Create Company", icon: Building2 },
    ],
    stats: [
      { title: "Total Admins", value: "30", change: "+12%", trend: "up" },
      { title: "Total Companies", value: "72", change: "+18%", trend: "up" },
      {
        title: "Active Subscriptions",
        value: "58",
        change: "+10%",
        trend: "up",
      },
      { title: "Expired Plans", value: "7", change: "-3%", trend: "down" },
      { title: "Total Users", value: "1,248", change: "+22%", trend: "up" },
      {
        title: "Monthly Revenue",
        value: "AED 48K",
        change: "+15%",
        trend: "up",
      },
    ],
    overviewTitle: "Super User Overview",
    overviewItems: [
      { label: "Top Country", value: "UAE", color: "text-blue-600" },
      {
        label: "Most Active Admin",
        value: "Admin-12",
        color: "text-green-600",
      },
      {
        label: "Pending Renewals",
        value: "14 Requests",
        color: "text-orange-500",
      },
      {
        label: "Blocked Companies",
        value: "3 Companies",
        color: "text-red-500",
      },
      { label: "System Health", value: "98.9%", color: "text-purple-500" },
    ],
    tableType: "superAdmin",
  },

  // =========================================
  // ADMINISTRATOR
  // =========================================
  administrator: {
    actions: [],

    stats: [
      {
        title: "Total Super Users",
        value: "18",
      },

      {
        title: "Active Countries",
        value: "12",
      },

      {
        title: "Total Companies",
        value: "248",
      },

      {
        title: "Global Users",
        value: "12,480",
      },
    ],

    overviewTitle: "Global Platform Overview",

    overviewItems: [
      {
        label: "Top Country",
        value: "UAE",
        color: "text-blue-600",
      },

      {
        label: "Latest Super User",
        value: "Niyas",
        color: "text-green-600",
      },

      {
        label: "Blocked Countries",
        value: "2 Countries",
        color: "text-red-500",
      },

      {
        label: "Server Health",
        value: "99.8%",
        color: "text-purple-500",
      },

      {
        label: "Pending Requests",
        value: "14 Requests",
        color: "text-orange-500",
      },
    ],

    tableType: "superAdmin",
  },
};
