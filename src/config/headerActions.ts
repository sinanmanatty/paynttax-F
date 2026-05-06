// config/headerActions.ts

import {
  CRUD_ACTIONS,
  BILLING_ACTIONS,
  HISTORY_ACTIONS,
  CRUD_ACTIONS_2,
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
    { label: "New Product" },
    { label: "Drafts" },
    { label: "Quick Create" },
    { label: "Refresh" },
  ],

  purchase_return: HISTORY_ACTIONS,
  purchase_order: [
    { label: "History" },
    { label: "Refresh" },
  ],
  purchase_history: [
    { label: "Export" },
  ],
  ledger_fund: [
    { label: "Export" },
  ],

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