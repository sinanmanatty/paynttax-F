// config/headerActions.ts
import {
  CRUD_ACTIONS,
  BILLING_ACTIONS,
  HISTORY_ACTIONS,
  CRUD_ACTIONS_2,
  SIMPLE_CREATE,
  EXPORT_ACTION,
  EXPORT_CREATE_ACTION,
} from "./commonActions";

export const headerActions = {
  billing: [
    { label: "Print", action: "print" },
    { label: "Create Invoice From", action: "create_invoice_from" },
    ...BILLING_ACTIONS,
  ],

  sales_return: [
    { label: "More Info", action: "more_info" },
    { label: "Print", action: "print", icon: "printer", iconOnly: true },
    { label: "Settings", action: "settings", icon: "settings", iconOnly: true },
  ],

  quotation: [
    { label: "More Info", action: "more_info" },
    { label: "Print", action: "print", icon: "printer", iconOnly: true },
    { label: "Settings", action: "settings", icon: "settings", iconOnly: true },
  ],

  sales_order: [
    { label: "Create Sales Order From", action: "from_quotation" },
    { label: "More Info", action: "more_info" },
    { label: "Print", action: "print", icon: "printer", iconOnly: true },
    { label: "Settings", action: "settings", icon: "settings", iconOnly: true },
  ],

  delivery_note: [
    { label: "Create Delivery Note From", action: "delivery_note_form" },
    { label: "More Info", action: "more_info" },
    { label: "Print", action: "print", icon: "printer", iconOnly: true },
    { label: "Settings", action: "settings", icon: "settings", iconOnly: true },
  ],

  proforma_invoice: [
    { label: "History", action: "history" },
    { label: "Drafts", action: "drafts" },
    { label: "Quick Create", action: "quick_create" },
    { label: "Refresh", action: "refresh" },
  ],

  credit_note: [
    { label: "History", action: "history" },
    { label: "Customer Summary", action: "customer_summary" },
    { label: "Quick Create", action: "quick_create" },
    { label: "Refresh", action: "refresh" },
  ],

  kot: [
    { label: "Print", action: "print" },
    { label: "Export", action: "export" },
    { label: "Send", action: "send" },
    { label: "Refresh", action: "refresh" },
    { label: "Create", action: "create", variant: "primary" },
  ],

  debit_note: [
    { label: "History", action: "history" },
    { label: "Supplier Summary", action: "supplier_summary" },
    { label: "Quick Create", action: "quick_create" },
    { label: "Refresh", action: "refresh" },
  ],

purchase: [
  { label: "Custom Fields",        icon: "settings",    variant: "outline" },
  { label: "Create Purchase From",    variant: "primary", action: "create_purchase_from" },
  { label: "More Info",            icon: "info-circle", variant: "outline" },
  { label: "Print",                icon: "printer",     variant: "outline" },
  { label: "Settings",             icon: "settings",    variant: "outline" },
],

  purchase_return: HISTORY_ACTIONS,

  purchase_order: [
    { label: "Custom Fields", icon: "settings", variant: "outline" },
    { label: "More Info", icon: "info-circle", variant: "outline" },
    { label: "Print", icon: "printer", variant: "outline" },
    { label: "Settings", icon: "settings", variant: "outline" },
  ],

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

  transaction_report: [
    { label: "Export", action: "export" },
    { label: "Send", action: "send" },
    { label: "Refresh", action: "refresh" },
  ],

  add_product: [
    { label: "Create", action: "create", variant: "primary" },
    { label: "Drafts", action: "drafts" },
    { label: "Export", action: "export" },
    { label: "Quick Create", action: "quick_create" },
    { label: "Refresh", action: "refresh" },
  ],

  stock: CRUD_ACTIONS_2,
  stock_report: CRUD_ACTIONS_2,
  tax_report: CRUD_ACTIONS_2,
  ledger_report: CRUD_ACTIONS_2,
  user: SIMPLE_CREATE,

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
  kot_report: CRUD_ACTIONS,

  settings: [],
};
