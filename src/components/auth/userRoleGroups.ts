// components/auth/userRoleGroups.ts
//
// Fixed job-role presets for the User "Select Roles" drawer
// (UserForm.tsx). Adapted from PAYNTTAX_User_Role_Permission_Audit_Report.md
// Section 11 / the approved EDIT-phase decision report.
//
// This is deliberately a separate file from roleGroups.ts, which defines
// Super Admin -> Admin business-category presets (a different concept,
// off-limits to touch here).
//
// Every list below is a *ceiling*, never granted verbatim: UserForm.tsx
// always intersects a chosen preset with the calling Admin's current
// live, normalized permissions before anything reaches a User. FULL
// ACCESS has no entry in FIXED_USER_ROLE_PRESETS on purpose -- it is
// dynamic by design and resolves at selection time to exactly the
// Admin's live permission set, never a hardcoded list.

import { PERMISSIONS } from "./permissions";

export type UserRolePreset =
  | "FULL_ACCESS"
  | "INVENTORY"
  | "ACCOUNTANT"
  | "CASHIER"
  | "SALES"
  | "PURCHASE"
  | "VIEWER"
  | "WAITER"
  | "KITCHEN"
  | "CUSTOM";

export type FixedUserRolePreset = Exclude<
  UserRolePreset,
  "FULL_ACCESS" | "CUSTOM"
>;

export const USER_ROLE_PRESET_LABELS: Record<UserRolePreset, string> = {
  FULL_ACCESS: "Full Access",
  INVENTORY: "Inventory",
  ACCOUNTANT: "Accountant",
  CASHIER: "Cashier",
  SALES: "Sales",
  PURCHASE: "Purchase",
  VIEWER: "Viewer",
  WAITER: "Waiter",
  KITCHEN: "Kitchen",
  CUSTOM: "Custom",
};

// The six fixed presets. Deliberately excludes ACCOUNTS / ACCOUNTS_PAYABLE
// / ACCOUNTS_RECEIVABLE / MASTER_DATA_IMPORT / COMPANY_SETTINGS /
// TAX_SETTINGS / BACKUP / SECURITY / SYSTEM_SETTINGS -- confirmed dead,
// orphaned, or administrative/system-level in the audit (Section 3/4 of
// the EDIT-phase decision report).
export const FIXED_USER_ROLE_PRESETS: Record<FixedUserRolePreset, string[]> = {
  INVENTORY: [
    PERMISSIONS.DASHBOARD,
    PERMISSIONS.INVENTORY,
    PERMISSIONS.ITEM,
    PERMISSIONS.STOCK,
    PERMISSIONS.PURCHASE,
    PERMISSIONS.PURCHASE_RETURN,
    PERMISSIONS.PURCHASE_ORDER,
    PERMISSIONS.PURCHASE_HISTORY,
    PERMISSIONS.DEBIT_NOTE,
    PERMISSIONS.STOCK_LOCATION,
    PERMISSIONS.STOCK_ADJUSTMENT_TYPE,
    PERMISSIONS.BARCODE_SERIES,
    PERMISSIONS.BARCODE,
    PERMISSIONS.CATEGORY,
    PERMISSIONS.UNIT,
    PERMISSIONS.SUPPLIER,
    PERMISSIONS.STOCK_REPORT,
    PERMISSIONS.OPENING_STOCK_REPORT,
    PERMISSIONS.STOCK_ADJUSTMENT,
    PERMISSIONS.STOCK_ADJUSTMENT_REPORT,
    PERMISSIONS.ITEM_EXPIRY_REPORT,
    PERMISSIONS.PURCHASE_REPORT,
    PERMISSIONS.PURCHASE_RETURN_REPORT,
  ],

  ACCOUNTANT: [
    PERMISSIONS.DASHBOARD,
    PERMISSIONS.RECEIPT,
    PERMISSIONS.PAYMENT,
    PERMISSIONS.PETTY_CASH,
    PERMISSIONS.JOURNAL,
    PERMISSIONS.BANK_RECONCILIATION,
    PERMISSIONS.LEDGER,
    PERMISSIONS.LEDGER_FUND,
    PERMISSIONS.BANK,
    PERMISSIONS.TAX_MASTER,
    PERMISSIONS.CREDIT_NOTE,
    PERMISSIONS.DEBIT_NOTE,
    PERMISSIONS.LEDGER_REPORT,
    PERMISSIONS.FINAL_REPORT,
    PERMISSIONS.PROFIT_LOSS_REPORT,
    PERMISSIONS.BALANCE_SHEET_REPORT,
    PERMISSIONS.TRIAL_BALANCE_REPORT,
    PERMISSIONS.DAY_BOOK_REPORT,
    PERMISSIONS.CASH_BOOK_REPORT,
    PERMISSIONS.BANK_BOOK_REPORT,
    PERMISSIONS.CHEQUE_REPORT,
    PERMISSIONS.CHEQUE_REGISTER_REPORT,
    PERMISSIONS.PDC_REPORT,
    PERMISSIONS.TAX_REPORT,
    PERMISSIONS.TAX_SUMMARY_REPORT,
    PERMISSIONS.OUTPUT_TAX_REPORT,
    PERMISSIONS.INPUT_TAX_REPORT,
    PERMISSIONS.AUDIT_REPORT,
  ],

  CASHIER: [
    PERMISSIONS.DASHBOARD,
    PERMISSIONS.POS,
    PERMISSIONS.BILLING,
    PERMISSIONS.SERVICE_INVOICE,
    PERMISSIONS.TRANSACTION_HISTORY,
    PERMISSIONS.SALES_RETURN,
    PERMISSIONS.CUSTOMER,
    PERMISSIONS.KOT,
    PERMISSIONS.KOT_TABLE_TRANSFER,
  ],

  SALES: [
    PERMISSIONS.DASHBOARD,
    // A salesperson raises the invoice too (2026-12-26): without it the Sales role could quote, order and deliver
    // but never bill the customer. The POS stays with the Cashier role.
    PERMISSIONS.BILLING,
    PERMISSIONS.QUOTATION,
    PERMISSIONS.SALES_ORDER,
    PERMISSIONS.DELIVERY_NOTE,
    PERMISSIONS.PROFORMA_INVOICE,
    PERMISSIONS.SALES_RETURN,
    PERMISSIONS.CREDIT_NOTE,
    PERMISSIONS.CUSTOMER,
    PERMISSIONS.TRANSACTION_HISTORY,
    PERMISSIONS.SALES_REPORT,
    PERMISSIONS.SERVICE_REPORT,
    PERMISSIONS.SALES_RETURN_REPORT,
  ],

  PURCHASE: [
    PERMISSIONS.DASHBOARD,
    PERMISSIONS.PURCHASE,
    PERMISSIONS.PURCHASE_RETURN,
    PERMISSIONS.PURCHASE_ORDER,
    PERMISSIONS.PURCHASE_HISTORY,
    PERMISSIONS.SUPPLIER,
    PERMISSIONS.DEBIT_NOTE,
    PERMISSIONS.PURCHASE_REPORT,
    PERMISSIONS.PURCHASE_RETURN_REPORT,
  ],

  VIEWER: [
    PERMISSIONS.DASHBOARD,
    PERMISSIONS.REPORT,
    PERMISSIONS.PURCHASE_REPORT,
    PERMISSIONS.PURCHASE_RETURN_REPORT,
    PERMISSIONS.SALES_REPORT,
    PERMISSIONS.SERVICE_REPORT,
    PERMISSIONS.SALES_RETURN_REPORT,
    PERMISSIONS.STOCK_REPORT,
    PERMISSIONS.OPENING_STOCK_REPORT,
    PERMISSIONS.STOCK_ADJUSTMENT_REPORT,
    PERMISSIONS.ITEM_EXPIRY_REPORT,
    PERMISSIONS.TAX_REPORT,
    PERMISSIONS.TAX_SUMMARY_REPORT,
    PERMISSIONS.OUTPUT_TAX_REPORT,
    PERMISSIONS.INPUT_TAX_REPORT,
    PERMISSIONS.LEDGER_REPORT,
    PERMISSIONS.FINAL_REPORT,
    PERMISSIONS.PROFIT_LOSS_REPORT,
    PERMISSIONS.BALANCE_SHEET_REPORT,
    PERMISSIONS.TRIAL_BALANCE_REPORT,
    PERMISSIONS.USER_ACTIVITY_REPORT,
    PERMISSIONS.AUDIT_REPORT,
    PERMISSIONS.BRANCH_REPORT,
    PERMISSIONS.DAY_BOOK_REPORT,
    PERMISSIONS.CASH_BOOK_REPORT,
    PERMISSIONS.BANK_BOOK_REPORT,
    PERMISSIONS.CHEQUE_REPORT,
    PERMISSIONS.CHEQUE_REGISTER_REPORT,
    PERMISSIONS.PDC_REPORT,
  ],

  // Restaurant / Cafe only (RESTAURANT_ROLE_PRESET_ORDER). The waiter sends KOTs from the waiter screen; the
  // kitchen login only works the kitchen display. Moving tables is ticked for the waiters who may (KOT_TABLE_TRANSFER).
  WAITER: [PERMISSIONS.KOT, PERMISSIONS.WAITER_SCREEN],
  KITCHEN: [PERMISSIONS.KDS_SCREEN],
};

/** Preset a new Waiter / Kitchen Staff account starts with. */
export const PRESET_FOR_STAFF_ROLE: Record<string, FixedUserRolePreset | undefined> = {
  waiter: "WAITER",
  kitchen_staff: "KITCHEN",
};

// Fixed detection/iteration order (audit report EDIT-phase, point 7 Step
// 5). Used both to render preset tabs in a stable order and to decide,
// on Edit User, which single preset (if any) a saved permission set
// matches -- first exact match wins.
export const FIXED_USER_ROLE_PRESET_ORDER: FixedUserRolePreset[] = [
  "INVENTORY",
  "ACCOUNTANT",
  "CASHIER",
  "SALES",
  "PURCHASE",
  "VIEWER",
];

/** Restaurants and cafes also get their two floor roles, first because they are the most used there. */
export const RESTAURANT_ROLE_PRESET_ORDER: FixedUserRolePreset[] = ["WAITER", "KITCHEN", ...FIXED_USER_ROLE_PRESET_ORDER];
