import {
  LayoutDashboard,
  Users,
  BarChart3,
  Settings,
  FileText,
  Package,
  Building2,
  Ticket,
  WalletCards,
  UtensilsCrossed,
  ShoppingCart,
  Inbox,
  ScrollText,
} from "lucide-react";

import type { SidebarItem } from "../types/sidebar";

export const purchaseSubmenuItems: SidebarItem[] = [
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
  { name: "Stock", path: "/inventory/stock", permission: "STOCK" },
  {
    name: "Inventory Units",
    path: "/inventory/units",
    permission: "STOCK",
    requiresCategory: ["HYPERMARKET"],
  },
  {
    name: "Serialized Transfers",
    path: "/inventory/unit-transfers",
    permission: "STOCK",
    requiresCategory: ["HYPERMARKET"],
  },
  {
    // Stock moved between stores and branches; a hypermarket has it on Serialized Transfers > Quantity.
    name: "Stock Transfer",
    path: "/inventory/stock-transfers",
    permission: "STOCK",
    requiresCategory: ["SUPERMARKET"],
  },
  {
    name: "Stock Adjustment",
    path: "/inventory/stock-adjustment",
    permission: "STOCK_ADJUSTMENT",
  },
  {
    name: "Units, Pricing & Returns",
    path: "/inventory/units-pricing",
    permission: "INVENTORY",
    // Any one of the page's pricing permissions opens it. A cashier with only Sales Return reaches its Returned goods
    // tab from Sales > Returned Goods: listed here too, it put a "Purchase" group in a cashier's menu.
    anyPermission: ["INVENTORY", "PRICE_LIST", "PRICE_OVERRIDE_APPROVE"],
  },
];

export const inventorySubmenuItems: SidebarItem[] = [
  // ── ITEM: first and most prominent. Same route/permission as the Purchase-module Item entry. ──
  { name: "Item", path: "/inventory/add-product", permission: "ITEM" },

  // ── GROUP 1: PARTIES ──────────────────────────────────────────────────────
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

  // ── GROUP 2: ADMINISTRATION ───────────────────────────────────────────────
  {
    name: "Branch",
    path: "/creation/branch",
    permission: "BRANCH",
  },
  {
    name: "Warehouse",
    path: "/creation/warehouse",
    permission: "STOCK_LOCATION",
  },
  // Billing counters of a branch: the POS opens one with the cash in its drawer (2026-12-25).
  {
    name: "Counters",
    path: "/creation/counter",
    permission: "BRANCH",
    hiddenForCategories: ["RESTAURANT", "CAFE", "LAUNDRY"],
  },
  {
    name: "Users",
    path: "/creation/users",
    permission: "USERS",
  },
  {
    name: "Employee",
    path: "/creation/employee",
    permission: "EMPLOYEE",
  },
  {
    name: "Vehicle",
    path: "/creation/vehicle",
    permission: "VEHICLE",
  },

  // ── GROUP 3: ACCOUNTING SETUP ─────────────────────────────────────────────
  {
    name: "Ledger",
    path: "/creation/ledger",
    permission: "LEDGER",
  },
  {
    name: "Account Groups",
    path: "/creation/account-groups",
    permission: "ACCOUNT_GROUPS",
  },
  {
    name: "Bank",
    path: "/creation/bank",
    permission: "BANK",
  },
  {
    name: "Payment Modes",
    path: "/creation/payment-mode",
    permission: "BANK",
  },
  {
    name: "Tax & Tax Models",
    path: "/creation/tax-tax-models",
    permission: "TAX_MASTER",
  },

  // ── GROUP 4: INVENTORY ────────────────────────────────────────────────────
  {
    name: "Units & Categories",
    path: "/creation/units-categories",
    permission: "UNITS_CATEGORIES",
  },
  {
    name: "Barcode Series",
    path: "/creation/barcode-series",
    permission: "BARCODE_SERIES",
  },
  {
    name: "Stock Location",
    path: "/creation/stock-location",
    permission: "STOCK_LOCATION",
  },
  {
    name: "Stock Adjustment Type",
    path: "/creation/stock-adjustment-type",
    permission: "STOCK_ADJUSTMENT_TYPE",
  },
  {
    name: "Offers & Combos",
    path: "/creation/offers-combos",
    permission: "OFFERS_COMBOS",
  },
];

/** The two screens of the shift open from the dashboard, never from the side menu, where KOT holds the masters. This list is
 *  for the page search only, so someone who took them off the dashboard still finds them. */
export const dashboardScreens: SidebarItem[] = [
  { name: "Kitchen Display", path: "/kds", permission: "KDS_SCREEN", requiresCategory: ["RESTAURANT", "CAFE"] },
  { name: "Waiter Screen", path: "/waiter", permission: "WAITER_SCREEN", requiresCategory: ["RESTAURANT", "CAFE"] },
];

const kotSubmenuItems = [
  {
    name: "Order Type",
    path: "/kot-masters/order-type",
    permission: "KOT_MASTERS",
  },
  {
    name: "Charge Types",
    path: "/kot-masters/charges",
    permission: "KOT_MASTERS",
  },
  {
    name: "Kitchen Master",
    path: "/kot-masters/kitchens",
    permission: "KOT_MASTERS",
  },
  {
    name: "Kitchen Printers",
    path: "/kot-masters/printers",
    permission: "KOT_MASTERS",
  },
  {
    name: "Floor Master",
    path: "/kot-masters/floors",
    permission: "KOT_MASTERS",
  },
  {
    name: "Section Master",
    path: "/kot-masters/sections",
    permission: "KOT_MASTERS",
  },
  {
    name: "Table Master",
    path: "/kot-masters/tables",
    permission: "KOT_MASTERS",
  },
  {
    name: "Preparation Message Master",
    path: "/kot-masters/preparation-message",
    permission: "KOT_MASTERS",
  },
  {
    name: "Restaurant Menu",
    path: "/kot-masters/menu",
    permission: "KOT_MASTERS",
  },
];

export const sidebarConfig: Record<string, SidebarItem[]> = {
  administrator: [
    { name: "Dashboard", icon: LayoutDashboard, path: "/dashboard" },
    { name: "Super Admin", icon: Users, path: "/superAdmin" },

    {
      name: "Requests",
      icon: Ticket,
      path: "/adminRequests",
    },
    { name: "Plans", icon: WalletCards, path: "/A_plans" },
    { name: "Plan requests", icon: Inbox, path: "/plan-requests" },
    { name: "Reports", icon: BarChart3, path: "/A_reports" },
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
      name: "Plan requests",
      icon: Inbox,
      path: "/plan-requests",
    },

    {
      name: "Platform audit",
      icon: ScrollText,
      path: "/platform-audit",
    },

    {
      name: "Reports",
      icon: FileText,
      path: "/reports",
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
    // KOT (KITCHEN) — own top-level section, was nested under Billing
    // ======================================================
    {
      name: "KOT",
      icon: UtensilsCrossed,
      path: "#",
      permission: "KOT",
      // Restaurant/Cafe-only concept -- restrict alongside permission so a
      // Grocery/Pharmacy/etc tenant whose role still carries a legacy KOT
      // permission grant (pre-dates the 2026-08-31 category split) doesn't
      // see this section. See project_kot_category_leak_2026_09_09.md.
      requiresCategory: ["RESTAURANT", "CAFE"],
      children: kotSubmenuItems,
    },

    // ======================================================
    // SALES  (USER ALL ACTIVITIES)
    // ======================================================
    {
      name: "Sales",
      icon: FileText,
      path: "/billing",
      permission: "BILLING",
      children: [
        { name: "POS", path: "/billing/pos", permission: "POS" },
        // "Billing" route is the Sales Invoice creation page (unchanged) --
        // label renamed to "Sales" to match the top-tab terminology
        // (components/common/ModuleTabs.tsx billingTabs) and pageTitles.ts.
        { name: "Sales", path: "/billing", permission: "BILLING" },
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
        { name: "Service Invoice", path: "/billing/service", permission: "SERVICE_INVOICE" },
        {
          name: "Sales Return",
          path: "/billing/return",
          permission: "SALES_RETURN",
        },
        // Goods customers brought back: restock or write off (the Returned goods tab of Units, Pricing & Returns).
        { name: "Returned Goods", path: "/billing/returned-goods", permission: "SALES_RETURN" },
        {
          name: "Transaction Report",
          path: "/billing/transaction-report",
          permission: "TRANSACTION_HISTORY",
        },
        {
          name: "Ledger Fund",
          path: "/billing/ledger",
          permission: "LEDGER_FUND",
        },
      ],
    },

    // ======================================================
    // PURCHASE  (USER ALL ACTIVITIES)
    // ======================================================
    {
      name: "Purchase",
      icon: ShoppingCart,
      path: "/inventory/purchase",
      permission: "INVENTORY",
      children: purchaseSubmenuItems,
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
          permission: "PAYMENT",
        },
        {
          name: "Receipt",
          path: "/accounting/receipt",
          permission: "RECEIPT",
        },
        {
          name: "Journal",
          path: "/accounting/journal",
          permission: "JOURNAL",
        },
        {
          name: "Contra",
          path: "/accounting/contra",
          permission: "JOURNAL",
        },
        {
          name: "Credit Note",
          path: "/billing/credit-note",
          permission: "CREDIT_NOTE",
        },
        {
          name: "Debit Note",
          path: "/inventory/debit-note",
          permission: "DEBIT_NOTE",
        },
        {
          name: "Petty Cash",
          path: "/accounting/petty-cash",
          permission: "PETTY_CASH",
        },
        {
          name: "Bank Reconciliation",
          path: "/accounting/bank-reconciliation",
          permission: "BANK_RECONCILIATION",
        },
      ],
    },

    // ======================================================
    // INVENTORY  (USER ALL ACTIVITIES)
    // ======================================================
    {
      name: "Inventory",
      icon: Package,
      path: "/creation/customer",
      permission: "CREATION",
      children: inventorySubmenuItems,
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
          permission: "SALES_REPORT",
          children: [
            {
              name: "Sales Report",
              path: "/report/sales-report",
              permission: "SALES_REPORT",
            },
            {
              name: "Item-wise Sales Report",
              path: "/report/item-sales-report",
              permission: "SALES_REPORT",
            },
            {
              name: "Offers Report",
              path: "/report/offers-report",
              permission: "SALES_REPORT",
            },
            {
              name: "Service Report",
              path: "/report/service-report",
              permission: "SERVICE_REPORT",
            },
            {
              name: "Sales Return Report",
              path: "/report/sales-return-report",
              permission: "SALES_RETURN_REPORT",
            },
          ],
        },
        {
          name: "KOT Report",
          path: "/report/kot-report",
          permission: "SALES_REPORT",
          requiresCategory: ["RESTAURANT", "CAFE"],
        },
        {
          name: "Refire Report",
          path: "/report/refire-report",
          permission: "KOT_MASTERS",
          requiresCategory: ["RESTAURANT", "CAFE"],
        },
        {
          name: "Stock Report",
          path: "#",
          permission: "STOCK_REPORT",
          children: [
            {
              name: "Stock Report",
              path: "/report/stock-report",
              permission: "STOCK_REPORT",
            },
            {
              name: "Opening Stock Report",
              path: "/report/opening-stock-report",
              permission: "OPENING_STOCK_REPORT",
            },
            {
              name: "Stock Adjustments",
              path: "/report/stock-adjustment-report",
              permission: "STOCK_ADJUSTMENT_REPORT",
            },
            {
              name: "Item Expiry Report",
              path: "/report/item-expiry-report",
              permission: "ITEM_EXPIRY_REPORT",
            },
          ],
        },
        {
          name: "Tax Report",
          path: "#",
          permission: "TAX_REPORT",
          children: [
            {
              name: "Input Tax Report",
              path: "/report/input-tax-report",
              permission: "INPUT_TAX_REPORT",
            },
            {
              name: "Output Tax Report",
              path: "/report/output-tax-report",
              permission: "OUTPUT_TAX_REPORT",
            },
            {
              name: "Tax Summary",
              path: "/report/tax-summary-report",
              permission: "TAX_SUMMARY_REPORT",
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
              permission: "PROFIT_LOSS_REPORT",
            },
            {
              name: "Balance Sheet",
              path: "/report/balance-sheet-report",
              permission: "BALANCE_SHEET_REPORT",
            },
            {
              name: "Trial Balance",
              path: "/report/trial-balance-report",
              permission: "TRIAL_BALANCE_REPORT",
            },
          ],
        },
        {
          name: "Ledger Report",
          path: "/report/ledger-report",
          permission: "LEDGER_REPORT",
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
          name: "Cheque Report",
          path: "#",
          permission: "CHEQUE_REPORT",
          children: [
            {
              name: "Cheque Register",
              path: "/report/cheque-register",
              permission: "CHEQUE_REGISTER_REPORT",
            },
            {
              name: "PDC Report",
              path: "/report/pdc-report",
              permission: "PDC_REPORT",
            },
          ],
        },
        {
          name: "Accounting",
          path: "#",
          permission: "VOUCHER_REGISTER",
          children: [
            {
              name: "Payment Report",
              path: "/report/payment-report",
              permission: "PAYMENT",
            },
            {
              name: "Receipt Report",
              path: "/report/receipt-report",
              permission: "RECEIPT",
            },
            {
              name: "Journal Report",
              path: "/report/journal-report",
              permission: "JOURNAL",
            },
            {
              name: "Contra Report",
              path: "/report/contra-report",
              permission: "JOURNAL",
            },
            {
              name: "Credit Note Report",
              path: "/report/credit-note-report",
              permission: "CREDIT_NOTE",
            },
            {
              name: "Debit Note Report",
              path: "/report/debit-note-report",
              permission: "DEBIT_NOTE",
            },
          ],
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
          name: "User-wise Report",
          path: "/report/user-wise",
          anyPermission: ["USER_ACTIVITY_REPORT", "AUDIT_REPORT", "REPORT"],
        },
        {
          name: "Counter & Shift Report",
          path: "/report/counter-shifts",
          anyPermission: ["SALES_REPORT", "CASH_BOOK_REPORT", "AUDIT_REPORT", "REPORT"],
          hiddenForCategories: ["RESTAURANT", "CAFE", "LAUNDRY"],
        },
        {
          name: "Branch Report",
          path: "/report/branch-report",
          permission: "BRANCH_REPORT",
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
          name: "General Settings",
          path: "/settings/general",
          permission: "SETTINGS",
        },
        {
          name: "Dashboard Shortcuts",
          path: "/settings/dashboard-shortcuts",
          permission: "DASHBOARD",
        },
        { name: "Print", path: "/settings/print", permission: "SETTINGS" },
        {
          name: "Barcode Designer",
          path: "/settings/barcode",
          permission: "BARCODE",
        },
        { name: "Plan & Billing", path: "/settings/billing", alwaysVisible: true },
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

    // KOT (KITCHEN) — own top-level section, was nested under Billing
    {
      name: "KOT",
      icon: UtensilsCrossed,
      path: "#",
      permission: "KOT",
      requiresCategory: ["RESTAURANT", "CAFE"],
      children: kotSubmenuItems,
    },

    {
      name: "Sales",
      icon: FileText,
      path: "/billing",
      permission: "BILLING",
      children: [
        { name: "POS", path: "/billing/pos", permission: "POS" },
        // "Billing" route is the Sales Invoice creation page (unchanged) --
        // label renamed to "Sales" to match the top-tab terminology
        // (components/common/ModuleTabs.tsx billingTabs) and pageTitles.ts.
        { name: "Sales", path: "/billing", permission: "BILLING" },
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
        { name: "Service Invoice", path: "/billing/service", permission: "SERVICE_INVOICE" },
        {
          name: "Sales Return",
          path: "/billing/return",
          permission: "SALES_RETURN",
        },
        // Goods customers brought back: restock or write off (the Returned goods tab of Units, Pricing & Returns).
        { name: "Returned Goods", path: "/billing/returned-goods", permission: "SALES_RETURN" },
        {
          name: "Transaction Report",
          path: "/billing/transaction-report",
          permission: "TRANSACTION_HISTORY",
        },
        {
          name: "Ledger Fund",
          path: "/billing/ledger",
          permission: "LEDGER_FUND",
        },
      ],
    },

    {
      name: "Purchase",
      icon: ShoppingCart,
      path: "/inventory/purchase",
      permission: "INVENTORY",
      children: purchaseSubmenuItems,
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
          permission: "PAYMENT",
        },
        {
          name: "Receipt",
          path: "/accounting/receipt",
          permission: "RECEIPT",
        },
        {
          name: "Journal",
          path: "/accounting/journal",
          permission: "JOURNAL",
        },
        {
          name: "Contra",
          path: "/accounting/contra",
          permission: "JOURNAL",
        },
        {
          name: "Credit Note",
          path: "/billing/credit-note",
          permission: "CREDIT_NOTE",
        },
        {
          name: "Debit Note",
          path: "/inventory/debit-note",
          permission: "DEBIT_NOTE",
        },
        {
          name: "Petty Cash",
          path: "/accounting/petty-cash",
          permission: "PETTY_CASH",
        },
      ],
    },

    {
      name: "Inventory",
      icon: Package,
      path: "/creation/customer",
      permission: "CREATION",
      children: inventorySubmenuItems,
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
          permission: "PURCHASE_REPORT",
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
          permission: "SALES_REPORT",
          children: [
            {
              name: "Sales Report",
              path: "/report/sales-report",
              permission: "SALES_REPORT",
            },
            {
              name: "Item-wise Sales Report",
              path: "/report/item-sales-report",
              permission: "SALES_REPORT",
            },
            {
              name: "Offers Report",
              path: "/report/offers-report",
              permission: "SALES_REPORT",
            },
            {
              name: "Service Report",
              path: "/report/service-report",
              permission: "SERVICE_REPORT",
            },
            {
              name: "Sales Return Report",
              path: "/report/sales-return-report",
              permission: "SALES_RETURN_REPORT",
            },
          ],
        },
        {
          name: "KOT Report",
          path: "/report/kot-report",
          permission: "SALES_REPORT",
          requiresCategory: ["RESTAURANT", "CAFE"],
        },
        {
          name: "Refire Report",
          path: "/report/refire-report",
          permission: "KOT_MASTERS",
          requiresCategory: ["RESTAURANT", "CAFE"],
        },
        {
          name: "Stock Report",
          path: "#",
          permission: "STOCK_REPORT",
          children: [
            {
              name: "Stock Report",
              path: "/report/stock-report",
              permission: "STOCK_REPORT",
            },
            {
              name: "Opening Stock Report",
              path: "/report/opening-stock-report",
              permission: "OPENING_STOCK_REPORT",
            },
            {
              name: "Stock Adjustments",
              path: "/report/stock-adjustment-report",
              permission: "STOCK_ADJUSTMENT_REPORT",
            },
            {
              name: "Item Expiry Report",
              path: "/report/item-expiry-report",
              permission: "ITEM_EXPIRY_REPORT",
            },
          ],
        },
        {
          name: "Tax Report",
          path: "#",
          permission: "TAX_REPORT",
          children: [
            {
              name: "Input Tax Report",
              path: "/report/input-tax-report",
              permission: "INPUT_TAX_REPORT",
            },
            {
              name: "Output Tax Report",
              path: "/report/output-tax-report",
              permission: "OUTPUT_TAX_REPORT",
            },
            {
              name: "Tax Summary",
              path: "/report/tax-summary-report",
              permission: "TAX_SUMMARY_REPORT",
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
              permission: "PROFIT_LOSS_REPORT",
            },
            {
              name: "Balance Sheet",
              path: "/report/balance-sheet-report",
              permission: "BALANCE_SHEET_REPORT",
            },
            {
              name: "Trial Balance",
              path: "/report/trial-balance-report",
              permission: "TRIAL_BALANCE_REPORT",
            },
          ],
        },
        {
          name: "Ledger Report",
          path: "/report/ledger-report",
          permission: "LEDGER_REPORT",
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
          name: "Cheque Report",
          path: "#",
          permission: "CHEQUE_REPORT",
          children: [
            {
              name: "Cheque Register",
              path: "/report/cheque-register",
              permission: "CHEQUE_REGISTER_REPORT",
            },
            {
              name: "PDC Report",
              path: "/report/pdc-report",
              permission: "PDC_REPORT",
            },
          ],
        },
        {
          name: "Accounting",
          path: "#",
          permission: "VOUCHER_REGISTER",
          children: [
            {
              name: "Payment Report",
              path: "/report/payment-report",
              permission: "PAYMENT",
            },
            {
              name: "Receipt Report",
              path: "/report/receipt-report",
              permission: "RECEIPT",
            },
            {
              name: "Journal Report",
              path: "/report/journal-report",
              permission: "JOURNAL",
            },
            {
              name: "Contra Report",
              path: "/report/contra-report",
              permission: "JOURNAL",
            },
            {
              name: "Credit Note Report",
              path: "/report/credit-note-report",
              permission: "CREDIT_NOTE",
            },
            {
              name: "Debit Note Report",
              path: "/report/debit-note-report",
              permission: "DEBIT_NOTE",
            },
          ],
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
          name: "User-wise Report",
          path: "/report/user-wise",
          anyPermission: ["USER_ACTIVITY_REPORT", "AUDIT_REPORT", "REPORT"],
        },
        {
          name: "Counter & Shift Report",
          path: "/report/counter-shifts",
          anyPermission: ["SALES_REPORT", "CASH_BOOK_REPORT", "AUDIT_REPORT", "REPORT"],
          hiddenForCategories: ["RESTAURANT", "CAFE", "LAUNDRY"],
        },
        {
          name: "Branch Report",
          path: "/report/branch-report",
          permission: "BRANCH_REPORT",
        },
      ],
    },
    {
      name: "Settings",
      icon: Settings,
      path: "#",
      permission: "SETTINGS",
      children: [
        {
          name: "General Settings",
          path: "/settings/general",
          permission: "SETTINGS",
        },
        {
          name: "Dashboard Shortcuts",
          path: "/settings/dashboard-shortcuts",
          permission: "DASHBOARD",
        },
        { name: "Print", path: "/settings/print", permission: "SETTINGS" },
        {
          name: "Barcode Designer",
          path: "/settings/barcode",
          permission: "BARCODE",
        },
      ],
    },
  ],
};
