// config/headerActions.ts
import {
  CRUD_ACTIONS,
  BILLING_ACTIONS,
  CRUD_ACTIONS_2,
  SIMPLE_CREATE,
  EXPORT_ACTION,
  EXPORT_CREATE_ACTION,
  PRINT_EXPORT_CREATE_ACTIONS,
  ORDERED_IMPORT_EXPORT_ACTIONS,
} from "./commonActions";

export const headerActions = {
  billing: [
    { label: "Print", action: "print", variant: "primary" },
    { label: "Create Invoice From", action: "create_invoice_from", variant: "primary" },
    ...BILLING_ACTIONS,
  ],

  service_invoice: [
    { label: "Create Invoice From", action: "create_invoice_from", variant: "primary" },
    { label: "More Info", action: "more_info", variant: "primary" },
    { label: "Report", action: "report", variant: "primary" },
    { label: "Print", action: "print", icon: "printer", iconOnly: true, variant: "primary" },
  ],

  sales_return: [
    { label: "Drafts", action: "drafts", variant: "primary" },
    { label: "Create Sales Return From", action: "create_from", variant: "primary" },
    // Phase 3E.2 PART 6 -- no-bill return entry point (opens
    // NoBillReturnModal; see salesReturnPage.tsx's onAction handler).
    { label: "Return by IMEI / Serial", action: "no_bill_return", variant: "primary" },
    { label: "More Info", action: "more_info", variant: "primary" },
    { label: "Report", action: "report", variant: "primary" },
    { label: "Print", action: "print", icon: "printer", iconOnly: true, variant: "primary" },
  ],

  quotation: [
    { label: "History", action: "history", variant: "primary" },
    { label: "Drafts", action: "drafts", variant: "primary" },
    { label: "More Info", action: "more_info", variant: "primary" },
    { label: "Print", action: "print", icon: "printer", iconOnly: true, variant: "primary" },
  ],

  sales_order: [
    { label: "History", action: "history", variant: "primary" },
    { label: "Drafts", action: "drafts", variant: "primary" },
    { label: "Create Sales Order From", action: "from_quotation", variant: "primary" },
    { label: "More Info", action: "more_info", variant: "primary" },
    { label: "Print", action: "print", icon: "printer", iconOnly: true, variant: "primary" },
  ],

  delivery_note: [
    { label: "History", action: "history", variant: "primary" },
    { label: "Drafts", action: "drafts", variant: "primary" },
    { label: "Create Delivery Note From", action: "delivery_note_form", variant: "primary" },
    { label: "More Info", action: "more_info", variant: "primary" },
    { label: "Print", action: "print", icon: "printer", iconOnly: true, variant: "primary" },
  ],

  proforma_invoice: [
    { label: "History",      action: "history",      variant: "primary" },
    { label: "Drafts",       action: "drafts",       variant: "primary" },
    { label: "Print",        action: "print", icon: "printer", iconOnly: true, variant: "primary" },
    { label: "Quick Create", action: "quick_create", variant: "primary" },
    { label: "Refresh",      action: "refresh",      variant: "primary" },
  ],

  credit_note: [
    { label: "History",          action: "history",          variant: "primary" },
    { label: "Customer Summary", action: "customer_summary", variant: "primary" },
    { label: "Quick Create",     action: "quick_create",     variant: "primary" },
    { label: "Refresh",          action: "refresh",          variant: "primary" },
  ],

  kot: [
    { label: "Print",   action: "print",   variant: "primary" },
    { label: "Export",  action: "export",  variant: "primary" },
    { label: "Send",    action: "send",    variant: "primary" },
    { label: "Refresh", action: "refresh", variant: "primary" },
    { label: "Create",  action: "create",  variant: "primary" },
  ],

  debit_note: [
    { label: "History",          action: "history",          variant: "primary" },
    { label: "Supplier Summary", action: "supplier_summary", variant: "primary" },
    { label: "Quick Create",     action: "quick_create",     variant: "primary" },
    { label: "Refresh",          action: "refresh",          variant: "primary" },
  ],

purchase: [
  { label: "Custom Fields",        icon: "settings",    variant: "primary" },
  { label: "Create Purchase From",    variant: "primary", action: "create_purchase_from" },
  { label: "Print",                icon: "printer",     variant: "primary" },
  { label: "Settings",             icon: "settings",    variant: "primary" },
],

  purchase_return: [
    { label: "Drafts", action: "drafts", variant: "primary" },
    { label: "More Info", action: "more_info", variant: "primary" },
    { label: "Report", action: "report", variant: "primary" },
    { label: "Print", action: "print", icon: "printer", iconOnly: true, variant: "primary" },
  ],

  purchase_order: [
    { label: "Drafts", action: "drafts", variant: "primary" },
    { label: "Custom Fields", icon: "settings", variant: "primary" },
    { label: "Print", icon: "printer", variant: "primary" },
    { label: "Settings", icon: "settings", variant: "primary" },
  ],

  ledger_fund: EXPORT_ACTION,
  user_activity_report: EXPORT_ACTION,
  user_wise_report: EXPORT_ACTION,
  counter_shift_report: EXPORT_ACTION,
  audit_report: EXPORT_ACTION,
  branch_report: EXPORT_ACTION,
  cheque_register_report: CRUD_ACTIONS_2,
  pdc_report: CRUD_ACTIONS_2,
  SA_report: EXPORT_ACTION,
  A_report: EXPORT_ACTION,
  Admin_Requests: EXPORT_ACTION,

  admin: EXPORT_CREATE_ACTION,
  SA_company: EXPORT_CREATE_ACTION,
  Super_Admin: EXPORT_CREATE_ACTION,
  A_plan: EXPORT_CREATE_ACTION,

  transaction_history: [
    { label: "Export",  action: "export",  variant: "primary" },
    { label: "Send",    action: "send",    variant: "primary" },
    { label: "Refresh", action: "refresh", variant: "primary" },
  ],

  transaction_report: [
    { label: "Export", action: "export", variant: "primary" },
    { label: "Print", action: "print", icon: "printer", iconOnly: true, variant: "primary" },
  ],

  add_product: [
    { label: "Create",       action: "create",       variant: "primary" },
    { label: "Import",       action: "import",       variant: "primary" },
    { label: "Export",       action: "export",       variant: "primary" },
  ],

  stock:        CRUD_ACTIONS_2,
  stock_report: CRUD_ACTIONS_2,
  opening_stock_report: CRUD_ACTIONS_2,
  stock_adjustment_report: PRINT_EXPORT_CREATE_ACTIONS,
  stock_adjustment_create: [
    { label: "More Info", action: "more_info", variant: "primary" },
    { label: "Report", action: "report", variant: "primary" },
    { label: "Print", action: "print", icon: "printer", iconOnly: true, variant: "primary" },
  ],
  item_expiry_report: CRUD_ACTIONS_2,
  tax_summary_report: CRUD_ACTIONS_2,
  tax_report:   CRUD_ACTIONS_2,
  ledger_report: CRUD_ACTIONS_2,
  laundry_reports: CRUD_ACTIONS_2,
  user:         SIMPLE_CREATE,

  // ── Master Data with Import/Export (see components/importExport/ImportWizard.tsx
  // and services/import_export/entity_registry.py — these 10 + add_product
  // above are the 11 entities the wizard supports) ─────────────────────────
  customer:             ORDERED_IMPORT_EXPORT_ACTIONS,
  supplier:             ORDERED_IMPORT_EXPORT_ACTIONS,
  category:             ORDERED_IMPORT_EXPORT_ACTIONS,
  ledger:               ORDERED_IMPORT_EXPORT_ACTIONS,
  tax_model:            ORDERED_IMPORT_EXPORT_ACTIONS,
  tax:                  ORDERED_IMPORT_EXPORT_ACTIONS,
  bank:                 ORDERED_IMPORT_EXPORT_ACTIONS,
  employee:             ORDERED_IMPORT_EXPORT_ACTIONS,
  vehicle:              ORDERED_IMPORT_EXPORT_ACTIONS,
  stockLocation:        ORDERED_IMPORT_EXPORT_ACTIONS,

  unit:                 CRUD_ACTIONS,
  payment_mode:         CRUD_ACTIONS,
  barcode_series:       CRUD_ACTIONS,
  tax_component:        CRUD_ACTIONS,
  offer_campaign:        SIMPLE_CREATE,
  combo_builder:         SIMPLE_CREATE,
  account_group:        CRUD_ACTIONS,
  branch:               CRUD_ACTIONS,
  warehouse:            [{ label: "Create", action: "create", variant: "primary" }],
  counter:              CRUD_ACTIONS,
  department:           CRUD_ACTIONS,
  stock_adjustment_type: CRUD_ACTIONS,
  floor:                  CRUD_ACTIONS,
  section:                CRUD_ACTIONS,
  table:                  CRUD_ACTIONS,
  chair:                  CRUD_ACTIONS,
  "order-type":           SIMPLE_CREATE,
  "charge-type":          CRUD_ACTIONS,
  kitchen:                CRUD_ACTIONS,
  "preparation-message":  CRUD_ACTIONS,
  purchase_report:        CRUD_ACTIONS,
  purchase_return_report: CRUD_ACTIONS,
  sales_report:           CRUD_ACTIONS,
  service_report:         CRUD_ACTIONS,
  sales_return_report:    CRUD_ACTIONS,
  kot_report:             CRUD_ACTIONS_2,
  refire_report:          CRUD_ACTIONS_2,
  item_sales_report:      CRUD_ACTIONS_2,

  settings: [],
};
