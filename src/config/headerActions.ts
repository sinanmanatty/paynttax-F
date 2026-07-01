// config/headerActions.ts

import {
  CRUD_ACTIONS,
  BILLING_ACTIONS,
  HISTORY_ACTIONS,
  CRUD_ACTIONS_2,
  SIMPLE_CREATE,
  EXPORT_ACTION,
  EXPORT_CREATE_ACTION
} from "./commonActions";

export const headerActions = {
  billing: BILLING_ACTIONS,
  sales_return: HISTORY_ACTIONS,

  quotation: [
    { label: "New Product" },
    { label: "History" },
    { label: "Drafts" },
    { label: "Quick Create" },
  ],

  sales_order: [
    { label: "History" },
    { label: "Drafts" },
    { label: "Quick Create" },
    { label: "Refresh" },
  ],

  delivery_note: [
    { label: "History" },
    { label: "Drafts" },
    { label: "Quick Create" },
    { label: "Refresh" },
  ],

  proforma_invoice: [
    { label: "History" },
    { label: "Drafts" },
    { label: "Quick Create" },
    { label: "Refresh" },
  ],

  credit_note: [
    { label: "History" },
    { label: "Customer Summary" },
    { label: "Quick Create" },
    { label: "Refresh" },
  ],

  debit_note: [
    { label: "History" },
    { label: "Supplier Summary" },
    { label: "Quick Create" },
    { label: "Refresh" },
  ],

  purchase: [
    { label: "Custom Fields",        icon: "settings",   variant: "outline" },
    { label: "Create Purchase From", icon: "file-plus",  variant: "primary"  },
    { label: "More Info",            icon: "info-circle", variant: "outline" },
    { label: "Print",                icon: "printer",    variant: "outline"  },
    { label: "Settings",             icon: "settings",   variant: "outline"  },
  ],

  purchase_return: HISTORY_ACTIONS,

  purchase_order: [
    { label: "Custom Fields", icon: "settings",   variant: "outline" },
    { label: "More Info",     icon: "info-circle", variant: "outline" },
    { label: "Print",         icon: "printer",    variant: "outline" },
    { label: "Settings",      icon: "settings",   variant: "outline" },
  ],

  purchase_history: EXPORT_ACTION,
  ledger_fund: EXPORT_ACTION,
  user_activity_report: EXPORT_ACTION,
  audit_report: EXPORT_ACTION,
  branch_report: EXPORT_ACTION,
  SA_report: EXPORT_ACTION,
  A_report: EXPORT_ACTION,
  Admin_Requests: EXPORT_ACTION,

  admin: EXPORT_CREATE_ACTION,
  SA_company: EXPORT_CREATE_ACTION,
  Super_Admin: EXPORT_CREATE_ACTION,
  A_plan: EXPORT_CREATE_ACTION,

  transaction_history: [
    { label: "Export" },
    { label: "Send" },
    { label: "Refresh" },
  ],

  add_product: [
    { label: "Create", variant: "primary" },
    { label: "Drafts" },
    { label: "Export" },
    { label: "Quick Create" },
    { label: "Refresh" },
  ],

  stock: CRUD_ACTIONS_2,
  stock_report: CRUD_ACTIONS_2,
  tax_report: CRUD_ACTIONS_2,
  ledger_report: CRUD_ACTIONS_2,
  user: SIMPLE_CREATE,
  // 🔥 MASTER PAGES (REUSED)
  customer: CRUD_ACTIONS,
  supplier: CRUD_ACTIONS,
  employee: CRUD_ACTIONS,
  bank: CRUD_ACTIONS,
  unit: CRUD_ACTIONS,
  category: CRUD_ACTIONS,
  ledger: CRUD_ACTIONS,
  account_group: CRUD_ACTIONS,
  branch: CRUD_ACTIONS,
  vehicle: CRUD_ACTIONS,
  warehouse: CRUD_ACTIONS,
  counter: CRUD_ACTIONS,
  department: CRUD_ACTIONS,
  purchase_report: CRUD_ACTIONS,
  purchase_return_report: CRUD_ACTIONS,
  sales_report: CRUD_ACTIONS,
  sales_return_report: CRUD_ACTIONS,
};