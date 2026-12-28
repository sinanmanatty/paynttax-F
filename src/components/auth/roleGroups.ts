import { PERMISSIONS } from "./permissions";

export type BusinessCategory =
  | "GROCERY"
  | "SUPERMARKET"
  | "HYPERMARKET"
  | "RESTAURANT"
  | "CAFE"
  | "BAKERY"
  | "WHOLESALE"
  | "PHARMACY"
  | "LAUNDRY"
  | "SELECT_ALL";

export type CategoryPermission = {
  label: string;
  permissions: string[];
};

export const BUSINESS_CATEGORIES: {
  value: BusinessCategory;
  label: string;
}[] = [
  {
    value: "GROCERY",
    label: "Grocery",
  },
  {
    value: "SUPERMARKET",
    label: "Supermarket",
  },
  {
    value: "HYPERMARKET",
    label: "Hypermarket",
  },
  {
    value: "RESTAURANT",
    label: "Restaurant",
  },
  {
    value: "CAFE",
    label: "Cafe",
  },
  {
    value: "BAKERY",
    label: "Bakery",
  },
  {
    value: "WHOLESALE",
    label: "Wholesale",
  },
  {
    value: "PHARMACY",
    label: "Pharmacy",
  },
  {
    value: "LAUNDRY",
    label: "Laundry & Dry Cleaning",
  },
  {
    value: "SELECT_ALL",
    label: "Full Access",
  },
];

export const CATEGORY_PERMISSIONS: Record<
  BusinessCategory,
  CategoryPermission[]
> = {
  // ============================================================
  // GROCERY
  // POS + BASIC ERP
  // ============================================================
  GROCERY: [
    {
      label: "Dashboard",
      permissions: [
        PERMISSIONS.DASHBOARD,
      ],
    },

    {
      label: "Billing",
      permissions: [
        PERMISSIONS.BILLING,
        PERMISSIONS.POS,
        PERMISSIONS.TRANSACTION_HISTORY,
        PERMISSIONS.SALES_RETURN,
      ],
    },

    {
      label: "Inventory",
      permissions: [
        PERMISSIONS.INVENTORY,
        PERMISSIONS.ITEM,
        PERMISSIONS.STOCK,
        PERMISSIONS.PURCHASE,
        PERMISSIONS.PURCHASE_RETURN,
        PERMISSIONS.PURCHASE_HISTORY,
        PERMISSIONS.STOCK_ADJUSTMENT,
      ],
    },

    {
      label: "Accounts",
      permissions: [
        PERMISSIONS.ACCOUNTS,
        PERMISSIONS.ACCOUNTS_PAYABLE,
        PERMISSIONS.ACCOUNTS_RECEIVABLE,
        PERMISSIONS.CREDIT_NOTE,
        PERMISSIONS.DEBIT_NOTE,
        PERMISSIONS.JOURNAL,
        PERMISSIONS.PAYMENT,
        PERMISSIONS.RECEIPT,
        PERMISSIONS.PETTY_CASH,
      ],
    },

    {
      label: "Creation",
      permissions: [
        PERMISSIONS.CREATION,
        PERMISSIONS.CUSTOMER,
        PERMISSIONS.SUPPLIER,
        PERMISSIONS.UNIT,
        PERMISSIONS.CATEGORY,
        PERMISSIONS.BUNDLE,
        PERMISSIONS.LEDGER,
        PERMISSIONS.TAX_MASTER,
        PERMISSIONS.OFFER,
        PERMISSIONS.BANK,
        PERMISSIONS.EMPLOYEE,
        PERMISSIONS.STOCK_LOCATION,
        PERMISSIONS.MASTER_DATA_IMPORT,
      ],
    },

    {
      label: "Report",
      permissions: [
        PERMISSIONS.REPORT,
        PERMISSIONS.SALES_REPORT,
        PERMISSIONS.PURCHASE_REPORT,
        PERMISSIONS.PURCHASE_RETURN_REPORT,
        PERMISSIONS.SALES_RETURN_REPORT,
        PERMISSIONS.STOCK_REPORT,
        PERMISSIONS.STOCK_ADJUSTMENT_REPORT,
        PERMISSIONS.ITEM_EXPIRY_REPORT,
        PERMISSIONS.TAX_REPORT,
        PERMISSIONS.TAX_SUMMARY_REPORT,
        PERMISSIONS.OUTPUT_TAX_REPORT,
        PERMISSIONS.INPUT_TAX_REPORT,
        PERMISSIONS.LEDGER_REPORT,
        PERMISSIONS.PROFIT_LOSS_REPORT,
        PERMISSIONS.DAY_BOOK_REPORT,
        PERMISSIONS.CASH_BOOK_REPORT,
        PERMISSIONS.BANK_BOOK_REPORT,
      ],
    },

    {
      label: "Settings",
      permissions: [
        PERMISSIONS.SETTINGS,
        PERMISSIONS.COMPANY_SETTINGS,
        PERMISSIONS.TAX_SETTINGS,
        PERMISSIONS.BARCODE,
      ],
    },
  ],

  // ============================================================
  // SUPERMARKET
  // FULL ERP + POS
  // ============================================================
  SUPERMARKET: [
    {
      label: "Dashboard",
      permissions: [
        PERMISSIONS.DASHBOARD,
      ],
    },

    {
      label: "Billing",
      permissions: [
        PERMISSIONS.BILLING,
        PERMISSIONS.SERVICE_INVOICE,
        PERMISSIONS.POS,
        PERMISSIONS.TRANSACTION_HISTORY,
        PERMISSIONS.SALES_RETURN,
        PERMISSIONS.QUOTATION,
        PERMISSIONS.SALES_ORDER,
        PERMISSIONS.DELIVERY_NOTE,
        PERMISSIONS.PROFORMA_INVOICE,
        PERMISSIONS.LEDGER_FUND,
      ],
    },

    {
      label: "Inventory",
      permissions: [
        PERMISSIONS.INVENTORY,
        PERMISSIONS.ITEM,
        PERMISSIONS.STOCK,
        PERMISSIONS.PURCHASE,
        PERMISSIONS.PURCHASE_RETURN,
        PERMISSIONS.PURCHASE_ORDER,
        PERMISSIONS.PURCHASE_HISTORY,
        PERMISSIONS.STOCK_ADJUSTMENT,
      ],
    },

    {
      label: "Accounts",
      permissions: [
        PERMISSIONS.ACCOUNTS,
        PERMISSIONS.ACCOUNTS_PAYABLE,
        PERMISSIONS.ACCOUNTS_RECEIVABLE,
        PERMISSIONS.JOURNAL,
        PERMISSIONS.CREDIT_NOTE,
        PERMISSIONS.DEBIT_NOTE,
        PERMISSIONS.BANK_RECONCILIATION,
        PERMISSIONS.PAYMENT,
        PERMISSIONS.RECEIPT,
        PERMISSIONS.PETTY_CASH,
      ],
    },

    {
      label: "Creation",
      permissions: [
        PERMISSIONS.CREATION,
        PERMISSIONS.USERS,
        PERMISSIONS.BRANCH,
        PERMISSIONS.CUSTOMER,
        PERMISSIONS.SUPPLIER,
        PERMISSIONS.UNIT,
        PERMISSIONS.BARCODE_SERIES,
        PERMISSIONS.CATEGORY,
        PERMISSIONS.BUNDLE,
        PERMISSIONS.LEDGER,
        PERMISSIONS.TAX_MASTER,
        PERMISSIONS.OFFER,
        PERMISSIONS.BANK,
        PERMISSIONS.EMPLOYEE,
        PERMISSIONS.VEHICLE,
        PERMISSIONS.STOCK_LOCATION,
        PERMISSIONS.MASTER_DATA_IMPORT,
        PERMISSIONS.STOCK_ADJUSTMENT_TYPE,
        PERMISSIONS.COUNTRIES,
        PERMISSIONS.DEPARTMENTS,
        PERMISSIONS.ACCOUNT_GROUPS,
      ],
    },

    {
      label: "Report",
      permissions: [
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
    },

    {
      label: "Settings",
      permissions: [
        PERMISSIONS.SETTINGS,
        PERMISSIONS.SYSTEM_SETTINGS,
        PERMISSIONS.COMPANY_SETTINGS,
        PERMISSIONS.TAX_SETTINGS,
        PERMISSIONS.BACKUP,
        PERMISSIONS.SECURITY,
        PERMISSIONS.BARCODE,
      ],
    },
  ],

  // ============================================================
  // HYPERMARKET
  // FULL ERP + POS
  // ============================================================
  HYPERMARKET: [
    {
      label: "Dashboard",
      permissions: [
        PERMISSIONS.DASHBOARD,
      ],
    },

    {
      label: "Billing",
      permissions: [
        PERMISSIONS.BILLING,
        PERMISSIONS.SERVICE_INVOICE,
        PERMISSIONS.POS,
        PERMISSIONS.TRANSACTION_HISTORY,
        PERMISSIONS.SALES_RETURN,
        PERMISSIONS.QUOTATION,
        PERMISSIONS.SALES_ORDER,
        PERMISSIONS.DELIVERY_NOTE,
        PERMISSIONS.PROFORMA_INVOICE,
        PERMISSIONS.LEDGER_FUND,
      ],
    },

    {
      label: "Inventory",
      permissions: [
        PERMISSIONS.INVENTORY,
        PERMISSIONS.ITEM,
        PERMISSIONS.STOCK,
        PERMISSIONS.PURCHASE,
        PERMISSIONS.PURCHASE_RETURN,
        PERMISSIONS.PURCHASE_ORDER,
        PERMISSIONS.PURCHASE_HISTORY,
        PERMISSIONS.STOCK_ADJUSTMENT,
      ],
    },

    {
      label: "Accounts",
      permissions: [
        PERMISSIONS.ACCOUNTS,
        PERMISSIONS.ACCOUNTS_PAYABLE,
        PERMISSIONS.ACCOUNTS_RECEIVABLE,
        PERMISSIONS.JOURNAL,
        PERMISSIONS.CREDIT_NOTE,
        PERMISSIONS.DEBIT_NOTE,
        PERMISSIONS.BANK_RECONCILIATION,
        PERMISSIONS.PAYMENT,
        PERMISSIONS.RECEIPT,
        PERMISSIONS.PETTY_CASH,
      ],
    },

    {
      label: "Creation",
      permissions: [
        PERMISSIONS.CREATION,
        PERMISSIONS.USERS,
        PERMISSIONS.BRANCH,
        PERMISSIONS.CUSTOMER,
        PERMISSIONS.SUPPLIER,
        PERMISSIONS.UNIT,
        PERMISSIONS.BARCODE_SERIES,
        PERMISSIONS.CATEGORY,
        PERMISSIONS.BUNDLE,
        PERMISSIONS.LEDGER,
        PERMISSIONS.TAX_MASTER,
        PERMISSIONS.OFFER,
        PERMISSIONS.BANK,
        PERMISSIONS.EMPLOYEE,
        PERMISSIONS.VEHICLE,
        PERMISSIONS.STOCK_LOCATION,
        PERMISSIONS.MASTER_DATA_IMPORT,
        PERMISSIONS.STOCK_ADJUSTMENT_TYPE,
        PERMISSIONS.COUNTRIES,
        PERMISSIONS.DEPARTMENTS,
        PERMISSIONS.ACCOUNT_GROUPS,
      ],
    },

    {
      label: "Report",
      permissions: [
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
    },

    {
      label: "Settings",
      permissions: [
        PERMISSIONS.SETTINGS,
        PERMISSIONS.SYSTEM_SETTINGS,
        PERMISSIONS.COMPANY_SETTINGS,
        PERMISSIONS.TAX_SETTINGS,
        PERMISSIONS.BACKUP,
        PERMISSIONS.SECURITY,
        PERMISSIONS.BARCODE,
      ],
    },
  ],

  // ============================================================
  // RESTAURANT
  // POS + KOT
  // ============================================================
  RESTAURANT: [
    {
      label: "Dashboard",
      permissions: [
        PERMISSIONS.DASHBOARD,
      ],
    },

    {
      label: "Billing",
      permissions: [
        PERMISSIONS.POS,
        PERMISSIONS.TRANSACTION_HISTORY,
        PERMISSIONS.SALES_RETURN,
      ],
    },

    {
      label: "Inventory",
      permissions: [
        PERMISSIONS.INVENTORY,
        PERMISSIONS.ITEM,
        PERMISSIONS.STOCK,
        PERMISSIONS.PURCHASE,
        PERMISSIONS.PURCHASE_RETURN,
        PERMISSIONS.PURCHASE_ORDER,
        PERMISSIONS.PURCHASE_HISTORY,
        PERMISSIONS.STOCK_ADJUSTMENT,
      ],
    },

    {
      label: "Accounts",
      permissions: [
        PERMISSIONS.ACCOUNTS,
        PERMISSIONS.ACCOUNTS_PAYABLE,
        PERMISSIONS.ACCOUNTS_RECEIVABLE,
        PERMISSIONS.JOURNAL,
        PERMISSIONS.CREDIT_NOTE,
        PERMISSIONS.DEBIT_NOTE,
        PERMISSIONS.BANK_RECONCILIATION,
        PERMISSIONS.PAYMENT,
        PERMISSIONS.RECEIPT,
        PERMISSIONS.PETTY_CASH,
      ],
    },

    {
      label: "KOT",
      permissions: [
        PERMISSIONS.KOT,
        PERMISSIONS.KOT_MASTERS,
        PERMISSIONS.KDS_SCREEN,
        PERMISSIONS.WAITER_SCREEN,
        PERMISSIONS.KOT_TABLE_TRANSFER,
      ],
    },

    {
      label: "Creation",
      permissions: [
        PERMISSIONS.CREATION,
        PERMISSIONS.USERS,
        PERMISSIONS.BRANCH,
        PERMISSIONS.CUSTOMER,
        PERMISSIONS.SUPPLIER,
        PERMISSIONS.UNIT,
        PERMISSIONS.CATEGORY,
        PERMISSIONS.BUNDLE,
        PERMISSIONS.LEDGER,
        PERMISSIONS.TAX_MASTER,
        PERMISSIONS.OFFER,
        PERMISSIONS.BANK,
        PERMISSIONS.EMPLOYEE,
        PERMISSIONS.STOCK_LOCATION,
        PERMISSIONS.MASTER_DATA_IMPORT,
        PERMISSIONS.DEPARTMENTS,
        PERMISSIONS.ACCOUNT_GROUPS,
      ],
    },

    {
      label: "Report",
      permissions: [
        PERMISSIONS.REPORT,
        PERMISSIONS.SALES_REPORT,
        PERMISSIONS.SALES_RETURN_REPORT,
        PERMISSIONS.PURCHASE_REPORT,
        PERMISSIONS.PURCHASE_RETURN_REPORT,
        PERMISSIONS.STOCK_REPORT,
        PERMISSIONS.STOCK_ADJUSTMENT_REPORT,
        PERMISSIONS.TAX_REPORT,
        PERMISSIONS.TAX_SUMMARY_REPORT,
        PERMISSIONS.OUTPUT_TAX_REPORT,
        PERMISSIONS.INPUT_TAX_REPORT,
        PERMISSIONS.LEDGER_REPORT,
        PERMISSIONS.PROFIT_LOSS_REPORT,
        PERMISSIONS.BALANCE_SHEET_REPORT,
        PERMISSIONS.TRIAL_BALANCE_REPORT,
        PERMISSIONS.DAY_BOOK_REPORT,
        PERMISSIONS.CASH_BOOK_REPORT,
        PERMISSIONS.BANK_BOOK_REPORT,
      ],
    },

    {
      label: "Settings",
      permissions: [
        PERMISSIONS.SETTINGS,
        PERMISSIONS.COMPANY_SETTINGS,
        PERMISSIONS.TAX_SETTINGS,
        PERMISSIONS.SECURITY,
      ],
    },
  ],

  // ============================================================
  // CAFE
  // POS + KOT
  // ============================================================
  CAFE: [
    {
      label: "Dashboard",
      permissions: [
        PERMISSIONS.DASHBOARD,
      ],
    },

    {
      label: "Billing",
      permissions: [
        PERMISSIONS.POS,
        PERMISSIONS.TRANSACTION_HISTORY,
        PERMISSIONS.SALES_RETURN,
      ],
    },

    {
      label: "Inventory",
      permissions: [
        PERMISSIONS.INVENTORY,
        PERMISSIONS.ITEM,
        PERMISSIONS.STOCK,
        PERMISSIONS.PURCHASE,
        PERMISSIONS.PURCHASE_RETURN,
        PERMISSIONS.PURCHASE_HISTORY,
        PERMISSIONS.STOCK_ADJUSTMENT,
      ],
    },

    {
      label: "Accounts",
      permissions: [
        PERMISSIONS.ACCOUNTS,
        PERMISSIONS.ACCOUNTS_PAYABLE,
        PERMISSIONS.ACCOUNTS_RECEIVABLE,
        PERMISSIONS.JOURNAL,
        PERMISSIONS.CREDIT_NOTE,
        PERMISSIONS.DEBIT_NOTE,
        PERMISSIONS.PAYMENT,
        PERMISSIONS.RECEIPT,
        PERMISSIONS.PETTY_CASH,
      ],
    },

    {
      label: "KOT",
      permissions: [
        PERMISSIONS.KOT,
        PERMISSIONS.KOT_MASTERS,
        PERMISSIONS.KDS_SCREEN,
        PERMISSIONS.WAITER_SCREEN,
        PERMISSIONS.KOT_TABLE_TRANSFER,
      ],
    },

    {
      label: "Creation",
      permissions: [
        PERMISSIONS.CREATION,
        PERMISSIONS.USERS,
        PERMISSIONS.BRANCH,
        PERMISSIONS.CUSTOMER,
        PERMISSIONS.SUPPLIER,
        PERMISSIONS.UNIT,
        PERMISSIONS.CATEGORY,
        PERMISSIONS.BUNDLE,
        PERMISSIONS.LEDGER,
        PERMISSIONS.TAX_MASTER,
        PERMISSIONS.OFFER,
        PERMISSIONS.BANK,
        PERMISSIONS.EMPLOYEE,
        PERMISSIONS.STOCK_LOCATION,
        PERMISSIONS.MASTER_DATA_IMPORT,
        PERMISSIONS.DEPARTMENTS,
        PERMISSIONS.ACCOUNT_GROUPS,
      ],
    },

    {
      label: "Report",
      permissions: [
        PERMISSIONS.REPORT,
        PERMISSIONS.SALES_REPORT,
        PERMISSIONS.SALES_RETURN_REPORT,
        PERMISSIONS.PURCHASE_REPORT,
        PERMISSIONS.STOCK_REPORT,
        PERMISSIONS.STOCK_ADJUSTMENT_REPORT,
        PERMISSIONS.TAX_REPORT,
        PERMISSIONS.TAX_SUMMARY_REPORT,
        PERMISSIONS.OUTPUT_TAX_REPORT,
        PERMISSIONS.INPUT_TAX_REPORT,
        PERMISSIONS.LEDGER_REPORT,
        PERMISSIONS.PROFIT_LOSS_REPORT,
        PERMISSIONS.DAY_BOOK_REPORT,
        PERMISSIONS.CASH_BOOK_REPORT,
      ],
    },

    {
      label: "Settings",
      permissions: [
        PERMISSIONS.SETTINGS,
        PERMISSIONS.COMPANY_SETTINGS,
        PERMISSIONS.TAX_SETTINGS,
      ],
    },
  ],

  // ============================================================
  // BAKERY
  // POS + KOT + INVENTORY
  // ============================================================
  BAKERY: [
    {
      label: "Dashboard",
      permissions: [
        PERMISSIONS.DASHBOARD,
      ],
    },

    {
      label: "Billing",
      permissions: [
        PERMISSIONS.POS,
        PERMISSIONS.TRANSACTION_HISTORY,
        PERMISSIONS.SALES_RETURN,
      ],
    },

    {
      label: "Inventory",
      permissions: [
        PERMISSIONS.INVENTORY,
        PERMISSIONS.ITEM,
        PERMISSIONS.STOCK,
        PERMISSIONS.PURCHASE,
        PERMISSIONS.PURCHASE_RETURN,
        PERMISSIONS.PURCHASE_ORDER,
        PERMISSIONS.PURCHASE_HISTORY,
        PERMISSIONS.STOCK_ADJUSTMENT,
      ],
    },

    {
      label: "Accounts",
      permissions: [
        PERMISSIONS.ACCOUNTS,
        PERMISSIONS.ACCOUNTS_PAYABLE,
        PERMISSIONS.ACCOUNTS_RECEIVABLE,
        PERMISSIONS.JOURNAL,
        PERMISSIONS.CREDIT_NOTE,
        PERMISSIONS.DEBIT_NOTE,
        PERMISSIONS.PAYMENT,
        PERMISSIONS.RECEIPT,
        PERMISSIONS.PETTY_CASH,
      ],
    },

    {
      label: "KOT",
      permissions: [
        PERMISSIONS.KOT,
        PERMISSIONS.KOT_MASTERS,
        PERMISSIONS.KDS_SCREEN,
        PERMISSIONS.WAITER_SCREEN,
        PERMISSIONS.KOT_TABLE_TRANSFER,
      ],
    },

    {
      label: "Creation",
      permissions: [
        PERMISSIONS.CREATION,
        PERMISSIONS.USERS,
        PERMISSIONS.BRANCH,
        PERMISSIONS.CUSTOMER,
        PERMISSIONS.SUPPLIER,
        PERMISSIONS.UNIT,
        PERMISSIONS.CATEGORY,
        PERMISSIONS.BUNDLE,
        PERMISSIONS.LEDGER,
        PERMISSIONS.TAX_MASTER,
        PERMISSIONS.OFFER,
        PERMISSIONS.BANK,
        PERMISSIONS.EMPLOYEE,
        PERMISSIONS.STOCK_LOCATION,
        PERMISSIONS.MASTER_DATA_IMPORT,
        PERMISSIONS.DEPARTMENTS,
        PERMISSIONS.ACCOUNT_GROUPS,
      ],
    },

    {
      label: "Report",
      permissions: [
        PERMISSIONS.REPORT,
        PERMISSIONS.SALES_REPORT,
        PERMISSIONS.SALES_RETURN_REPORT,
        PERMISSIONS.PURCHASE_REPORT,
        PERMISSIONS.PURCHASE_RETURN_REPORT,
        PERMISSIONS.STOCK_REPORT,
        PERMISSIONS.STOCK_ADJUSTMENT_REPORT,
        PERMISSIONS.ITEM_EXPIRY_REPORT,
        PERMISSIONS.TAX_REPORT,
        PERMISSIONS.TAX_SUMMARY_REPORT,
        PERMISSIONS.OUTPUT_TAX_REPORT,
        PERMISSIONS.INPUT_TAX_REPORT,
        PERMISSIONS.LEDGER_REPORT,
        PERMISSIONS.PROFIT_LOSS_REPORT,
        PERMISSIONS.DAY_BOOK_REPORT,
        PERMISSIONS.CASH_BOOK_REPORT,
      ],
    },

    {
      label: "Settings",
      permissions: [
        PERMISSIONS.SETTINGS,
        PERMISSIONS.COMPANY_SETTINGS,
        PERMISSIONS.TAX_SETTINGS,
      ],
    },
  ],

  // ============================================================
  // WHOLESALE
  // ERP + SALES + PURCHASE + INVENTORY
  // ============================================================
  WHOLESALE: [
    {
      label: "Dashboard",
      permissions: [
        PERMISSIONS.DASHBOARD,
      ],
    },

    {
      label: "Billing",
      permissions: [
        PERMISSIONS.BILLING,
        PERMISSIONS.SERVICE_INVOICE,
        PERMISSIONS.TRANSACTION_HISTORY,
        PERMISSIONS.SALES_RETURN,
        PERMISSIONS.QUOTATION,
        PERMISSIONS.SALES_ORDER,
        PERMISSIONS.DELIVERY_NOTE,
        PERMISSIONS.PROFORMA_INVOICE,
        PERMISSIONS.LEDGER_FUND,
      ],
    },

    {
      label: "Inventory",
      permissions: [
        PERMISSIONS.INVENTORY,
        PERMISSIONS.ITEM,
        PERMISSIONS.STOCK,
        PERMISSIONS.PURCHASE,
        PERMISSIONS.PURCHASE_RETURN,
        PERMISSIONS.PURCHASE_ORDER,
        PERMISSIONS.PURCHASE_HISTORY,
        PERMISSIONS.STOCK_ADJUSTMENT,
      ],
    },

    {
      label: "Accounts",
      permissions: [
        PERMISSIONS.ACCOUNTS,
        PERMISSIONS.ACCOUNTS_PAYABLE,
        PERMISSIONS.ACCOUNTS_RECEIVABLE,
        PERMISSIONS.JOURNAL,
        PERMISSIONS.CREDIT_NOTE,
        PERMISSIONS.DEBIT_NOTE,
        PERMISSIONS.BANK_RECONCILIATION,
        PERMISSIONS.PAYMENT,
        PERMISSIONS.RECEIPT,
        PERMISSIONS.PETTY_CASH,
      ],
    },

    {
      label: "Creation",
      permissions: [
        PERMISSIONS.CREATION,
        PERMISSIONS.USERS,
        PERMISSIONS.BRANCH,
        PERMISSIONS.CUSTOMER,
        PERMISSIONS.SUPPLIER,
        PERMISSIONS.UNIT,
        PERMISSIONS.BARCODE_SERIES,
        PERMISSIONS.CATEGORY,
        PERMISSIONS.BUNDLE,
        PERMISSIONS.LEDGER,
        PERMISSIONS.TAX_MASTER,
        PERMISSIONS.OFFER,
        PERMISSIONS.BANK,
        PERMISSIONS.EMPLOYEE,
        PERMISSIONS.VEHICLE,
        PERMISSIONS.STOCK_LOCATION,
        PERMISSIONS.MASTER_DATA_IMPORT,
        PERMISSIONS.STOCK_ADJUSTMENT_TYPE,
        PERMISSIONS.COUNTRIES,
        PERMISSIONS.DEPARTMENTS,
        PERMISSIONS.ACCOUNT_GROUPS,
      ],
    },

    {
      label: "Report",
      permissions: [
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
    },

    {
      label: "Settings",
      permissions: [
        PERMISSIONS.SETTINGS,
        PERMISSIONS.SYSTEM_SETTINGS,
        PERMISSIONS.COMPANY_SETTINGS,
        PERMISSIONS.TAX_SETTINGS,
        PERMISSIONS.BACKUP,
        PERMISSIONS.SECURITY,
        PERMISSIONS.BARCODE,
      ],
    },
  ],

  // ============================================================
  // PHARMACY
  // POS + INVENTORY + PURCHASE + EXPIRY
  // ============================================================
  PHARMACY: [
    {
      label: "Dashboard",
      permissions: [
        PERMISSIONS.DASHBOARD,
      ],
    },

    {
      label: "Billing",
      permissions: [
        PERMISSIONS.POS,
        PERMISSIONS.TRANSACTION_HISTORY,
        PERMISSIONS.SALES_RETURN,
      ],
    },

    {
      label: "Inventory",
      permissions: [
        PERMISSIONS.INVENTORY,
        PERMISSIONS.ITEM,
        PERMISSIONS.STOCK,
        PERMISSIONS.PURCHASE,
        PERMISSIONS.PURCHASE_RETURN,
        PERMISSIONS.PURCHASE_ORDER,
        PERMISSIONS.PURCHASE_HISTORY,
        PERMISSIONS.STOCK_ADJUSTMENT,
      ],
    },

    {
      label: "Accounts",
      permissions: [
        PERMISSIONS.ACCOUNTS,
        PERMISSIONS.ACCOUNTS_PAYABLE,
        PERMISSIONS.ACCOUNTS_RECEIVABLE,
        PERMISSIONS.JOURNAL,
        PERMISSIONS.CREDIT_NOTE,
        PERMISSIONS.DEBIT_NOTE,
        PERMISSIONS.PAYMENT,
        PERMISSIONS.RECEIPT,
        PERMISSIONS.PETTY_CASH,
      ],
    },

    {
      label: "Creation",
      permissions: [
        PERMISSIONS.CREATION,
        PERMISSIONS.USERS,
        PERMISSIONS.BRANCH,
        PERMISSIONS.CUSTOMER,
        PERMISSIONS.SUPPLIER,
        PERMISSIONS.UNIT,
        PERMISSIONS.CATEGORY,
        PERMISSIONS.BUNDLE,
        PERMISSIONS.LEDGER,
        PERMISSIONS.TAX_MASTER,
        PERMISSIONS.OFFER,
        PERMISSIONS.BANK,
        PERMISSIONS.EMPLOYEE,
        PERMISSIONS.STOCK_LOCATION,
        PERMISSIONS.MASTER_DATA_IMPORT,
      ],
    },

    {
      label: "Report",
      permissions: [
        PERMISSIONS.REPORT,
        PERMISSIONS.SALES_REPORT,
        PERMISSIONS.SALES_RETURN_REPORT,
        PERMISSIONS.PURCHASE_REPORT,
        PERMISSIONS.PURCHASE_RETURN_REPORT,
        PERMISSIONS.STOCK_REPORT,
        PERMISSIONS.STOCK_ADJUSTMENT_REPORT,
        PERMISSIONS.ITEM_EXPIRY_REPORT,
        PERMISSIONS.TAX_REPORT,
        PERMISSIONS.TAX_SUMMARY_REPORT,
        PERMISSIONS.OUTPUT_TAX_REPORT,
        PERMISSIONS.INPUT_TAX_REPORT,
        PERMISSIONS.LEDGER_REPORT,
        PERMISSIONS.PROFIT_LOSS_REPORT,
        PERMISSIONS.DAY_BOOK_REPORT,
        PERMISSIONS.CASH_BOOK_REPORT,
      ],
    },

    {
      label: "Settings",
      permissions: [
        PERMISSIONS.SETTINGS,
        PERMISSIONS.COMPANY_SETTINGS,
        PERMISSIONS.TAX_SETTINGS,
        PERMISSIONS.SECURITY,
        PERMISSIONS.BARCODE,
      ],
    },
  ],

  // ============================================================
  // SELECT_ALL (FULL ACCESS)
  // Dynamically derived from the master PERMISSIONS list -- never
  // manually enumerated, so any permission added to permissions.ts
  // is automatically included here without another mapping update.
  // ============================================================
  SELECT_ALL: [
    {
      label: "Full Access",
      // Full Access never includes Laundry (spec D2/F4): the LAUNDRY_* codes
      // are left out so this list stays exactly what it was before Laundry.
      permissions: Object.values(PERMISSIONS).filter((p) => !p.startsWith("LAUNDRY_")),
    },
  ],

  // ============================================================
  // LAUNDRY (Laundry & Dry Cleaning, Phase 1)
  // Same list as the backend allow-list (common/categoryModules.py):
  // no POS, Sales, Purchase, Inventory, KOT, Offers, Credit Note.
  // ============================================================
  LAUNDRY: [
    { label: "Dashboard", permissions: [PERMISSIONS.DASHBOARD] },
    {
      label: "Laundry",
      permissions: [
        PERMISSIONS.LAUNDRY_ORDER,
        PERMISSIONS.LAUNDRY_PROCESS,
        PERMISSIONS.LAUNDRY_DELIVERY,
        PERMISSIONS.LAUNDRY_CANCEL,
        PERMISSIONS.LAUNDRY_DISCOUNT,
        PERMISSIONS.LAUNDRY_PRICE_OVERRIDE,
        PERMISSIONS.LAUNDRY_OVERRIDE,
      ],
    },
    { label: "Laundry Masters", permissions: [PERMISSIONS.LAUNDRY_MASTERS] },
    // SERVICE_INVOICE only because the Service Invoices list API needs it; manual
    // creation stays blocked for LAUNDRY by the backend route gate (spec F18).
    { label: "Billing", permissions: [PERMISSIONS.SERVICE_REPORT, PERMISSIONS.SERVICE_INVOICE, PERMISSIONS.RECEIPT] },
    {
      label: "Accounts",
      permissions: [
        PERMISSIONS.ACCOUNTS,
        PERMISSIONS.ACCOUNTS_RECEIVABLE,
        PERMISSIONS.PAYMENT,
        PERMISSIONS.JOURNAL,
        PERMISSIONS.PETTY_CASH,
        PERMISSIONS.BANK_RECONCILIATION,
      ],
    },
    {
      label: "Creation",
      permissions: [
        PERMISSIONS.CREATION,
        PERMISSIONS.CUSTOMER,
        PERMISSIONS.BRANCH,
        PERMISSIONS.USERS,
        PERMISSIONS.EMPLOYEE,
        PERMISSIONS.LEDGER,
        PERMISSIONS.ACCOUNT_GROUPS,
        PERMISSIONS.BANK,
        PERMISSIONS.TAX_MASTER,
      ],
    },
    {
      label: "Report",
      permissions: [
        PERMISSIONS.REPORT,
        PERMISSIONS.LAUNDRY_REPORT,
        PERMISSIONS.CHEQUE_REPORT,
        PERMISSIONS.CHEQUE_REGISTER_REPORT,
        PERMISSIONS.PDC_REPORT,
        PERMISSIONS.TAX_REPORT,
        PERMISSIONS.OUTPUT_TAX_REPORT,
        PERMISSIONS.TAX_SUMMARY_REPORT,
        PERMISSIONS.FINAL_REPORT,
        PERMISSIONS.PROFIT_LOSS_REPORT,
        PERMISSIONS.BALANCE_SHEET_REPORT,
        PERMISSIONS.TRIAL_BALANCE_REPORT,
        PERMISSIONS.LEDGER_REPORT,
        PERMISSIONS.DAY_BOOK_REPORT,
        PERMISSIONS.CASH_BOOK_REPORT,
        PERMISSIONS.BANK_BOOK_REPORT,
        PERMISSIONS.USER_ACTIVITY_REPORT,
        PERMISSIONS.AUDIT_REPORT,
        PERMISSIONS.BRANCH_REPORT,
      ],
    },
    {
      label: "Settings",
      permissions: [
        PERMISSIONS.SETTINGS,
        PERMISSIONS.COMPANY_SETTINGS,
        PERMISSIONS.TAX_SETTINGS,
        PERMISSIONS.LAUNDRY_SETTINGS,
      ],
    },
  ],
};

