// services/billing/ledgerService.ts
// ⚠️ Save with EXACTLY this name (your old file was "Ledgerservice .ts"
//    with a trailing space — delete it and update all imports to:
//    import { ... } from "../../../services/billing/ledgerService";
//
// URLs updated to the new /ledger-fund prefix so the Ledger Fund module
// (customer receipts / supplier payments shortcut) never collides with
// the accounting ledger CRUD routes (/ledger/{ledger_id}).

import api from "../../api/api";

// ═════════════════════════════════════════════════════════════════════════════
// TYPES / INTERFACES
// ═════════════════════════════════════════════════════════════════════════════

export interface CustomerLedger {
  id: number;
  name: string;
  email?: string;
  phone?: string;
  trn_no?: string;
  totalSale: number;
  returns: number;    // sales returns + credit notes
  received: number;   // paid at billing + receipts - refunds
  other: number;      // opening balance, debit notes, journals (Dr positive)
  balance: number;
}

export interface SupplierLedger {
  id: number;
  name: string;
  email?: string;
  phone?: string;
  registration_no?: string;
  totalPurchase: number;
  returns: number;    // purchase returns + debit notes
  paid: number;       // paid at purchase + payments - refunds
  other: number;      // opening balance, credit notes, journals (Cr positive)
  balance: number;
}

export interface InvoiceForReceipt {
  id: number;
  invoice_no: string;
  invoice_date: string;
  total_amount: number;
  received_amount: number;
  remaining_balance: number;
}

export interface BillForPayment {
  id: number;
  purchase_no: string;
  purchase_date: string;
  total_amount: number;
  paid_amount: number;
  remaining_balance: number;
}

export interface ReceiptCreate {
  customer_id: number;
  invoice_id?: number;
  bank_id?: number | null;
  amount: number;
  payment_type: "Cash" | "Bank Transfer" | "Cheque" | "Online";
  remarks?: string;
  payment_date?: string;
  // Only meaningful when payment_type === "Cheque".
  cheque_number?: string;
  cheque_date?: string;
  pdc_cheque?: boolean;
  // One key per submission attempt: a retry of the same attempt returns the saved document.
  idempotency_key?: string;
}

export interface PaymentCreate {
  supplier_id: number;
  bill_id?: number;
  bank_id?: number | null;
  amount: number;
  payment_type: "Cash" | "Bank Transfer" | "Cheque" | "Online";
  remarks?: string;
  payment_date?: string;
  cheque_number?: string;
  cheque_date?: string;
  pdc_cheque?: boolean;
  // One key per submission attempt: a retry of the same attempt returns the saved document.
  idempotency_key?: string;
}

// ═════════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═════════════════════════════════════════════════════════════════════════════

export const PAYMENT_TYPES = [
  "Cash",
  "Bank Transfer",
  "Cheque",
  "Online",
] as const;

// ═════════════════════════════════════════════════════════════════════════════
// LEDGER FUND — main page (customer sales / supplier purchases)
// ═════════════════════════════════════════════════════════════════════════════

/** All customers with total_sale / received_amount / balance */
export const getCustomerLedgerFund = () =>
  api.get("/ledger-fund/customer");

/** All suppliers with total_purchase / paid_amount / balance */
export const getSupplierLedgerFund = () =>
  api.get("/ledger-fund/supplier");

// ═════════════════════════════════════════════════════════════════════════════
// RECEIPT API CALLS (unchanged — /receipt routes have no conflict)
// ═════════════════════════════════════════════════════════════════════════════

/** Pending invoices for a customer (Receipt form dropdown) */
export const getCustomerInvoices = (customerId: number) =>
  api.get(`/receipt/customer/${customerId}/invoices`);

/** Create a receipt (payment from customer) */
export const getReceipts = (params?: { include_cancelled?: boolean }) => api.get("/receipt", { params });

export const createReceipt = (data: ReceiptCreate) =>
  api.post("/receipt", data);

export const getReceiptsByCustomer = (customerId: number) =>
  api.get(`/receipt/customer/${customerId}`);

export const getReceiptById = (receiptId: number) =>
  api.get(`/receipt/${receiptId}`);

export const getReceiptSummary = () =>
  api.get("/receipt/summary");

/** Cancel a customer receipt and reverse linked journal entry */
export const cancelReceipt = (receiptId: number, reason: string) =>
  api.post(`/receipt/${receiptId}/cancel`, { reason });

// ═════════════════════════════════════════════════════════════════════════════
// PAYMENT API CALLS (unchanged — /payment routes have no conflict)
// ═════════════════════════════════════════════════════════════════════════════

/** Pending bills for a supplier (Payment form dropdown) */
export const getSupplierBills = (supplierId: number) =>
  api.get(`/payment/supplier/${supplierId}/bills`);

/** Create a payment (payment to supplier) */
export const getPayments = (params?: { include_cancelled?: boolean }) => api.get("/payment", { params });

export const createPayment = (data: PaymentCreate) =>
  api.post("/payment", data);

export const getPaymentsBySupplier = (supplierId: number) =>
  api.get(`/payment/supplier/${supplierId}`);

export const getPaymentById = (paymentId: number) =>
  api.get(`/payment/${paymentId}`);

export const getPaymentSummary = () =>
  api.get("/payment/summary");

/** Cancel a supplier payment and reverse linked journal entry */
export const cancelPayment = (paymentId: number, reason: string) =>
  api.post(`/payment/${paymentId}/cancel`, { reason });

// ═════════════════════════════════════════════════════════════════════════════
// TRANSACTION API CALLS — new /ledger-fund prefix
// ═════════════════════════════════════════════════════════════════════════════

export const getCustomerCashTransactions = (customerId?: number) =>
  api.get("/ledger-fund/customer/transactions/cash", {
    params: customerId ? { customer_id: customerId } : undefined,
  });

export const getCustomerCreditTransactions = (customerId?: number) =>
  api.get("/ledger-fund/customer/transactions/credit", {
    params: customerId ? { customer_id: customerId } : undefined,
  });

export const getSupplierCashTransactions = (supplierId?: number) =>
  api.get("/ledger-fund/supplier/transactions/cash", {
    params: supplierId ? { supplier_id: supplierId } : undefined,
  });

export const getSupplierCreditTransactions = (supplierId?: number) =>
  api.get("/ledger-fund/supplier/transactions/credit", {
    params: supplierId ? { supplier_id: supplierId } : undefined,
  });

// ═════════════════════════════════════════════════════════════════════════════
// VOUCHER API CALLS — new /ledger-fund prefix
// ═════════════════════════════════════════════════════════════════════════════

export const getCustomerVouchers = (customerId?: number) =>
  api.get("/ledger-fund/customer/vouchers", {
    params: customerId ? { customer_id: customerId } : undefined,
  });

export const getSupplierVouchers = (supplierId?: number) =>
  api.get("/ledger-fund/supplier/vouchers", {
    params: supplierId ? { supplier_id: supplierId } : undefined,
  });

export const getLedgerVouchers = () =>
  api.get("/ledger-fund/vouchers");

// ═════════════════════════════════════════════════════════════════════════════
// REPORT API CALLS — new /ledger-fund prefix
// ═════════════════════════════════════════════════════════════════════════════

export const getCustomerLedgerReport = (customerId?: number) =>
  api.get("/ledger-fund/customer/report", {
    params: customerId ? { customer_id: customerId } : undefined,
  });

export const getSupplierLedgerReport = (supplierId?: number) =>
  api.get("/ledger-fund/supplier/report", {
    params: supplierId ? { supplier_id: supplierId } : undefined,
  });

// ═════════════════════════════════════════════════════════════════════════════
// GL LEDGER STATEMENTS (LF-04) — General Ledger backed, server-filtered by date
// ═════════════════════════════════════════════════════════════════════════════

export type BalanceSide = "DR" | "CR" | null;

export interface GlStatementRow {
  sl: number;
  date: string | null;
  dateTime: string | null;
  voucherId: number;
  voucherNo: string | null;
  voucherType: string | null;
  sourceType: string | null;
  sourceId: number | null;
  documentRef: string | null;
  isReversal: boolean;
  voucherStatus: string | null;
  ledgerId: number;
  particulars: string | null;
  debit: number;
  credit: number;
  runningBalance: number;
  balanceSide: BalanceSide;
}

export interface GlStatement {
  partyId: number;
  partyType: "customer" | "supplier";
  balanceConvention: string;
  fromDate: string | null;
  toDate: string | null;
  openingBalance: number;
  openingSide: BalanceSide;
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
  closingSide: BalanceSide;
  legacyOpeningOverlap: boolean;
  rows: GlStatementRow[];
}

const statementParams = (fromDate?: string, toDate?: string) => ({
  ...(fromDate ? { from_date: fromDate } : {}),
  ...(toDate ? { to_date: toDate } : {}),
});

/** GL statement of one customer (debit-positive receivable). Dates are optional ISO yyyy-mm-dd. */
export const getCustomerLedgerStatement = (customerId: number, fromDate?: string, toDate?: string) =>
  api.get("/ledger-fund/customer/statement", {
    params: { customer_id: customerId, ...statementParams(fromDate, toDate) },
  });

/** GL statement of one supplier (credit-positive payable). Dates are optional ISO yyyy-mm-dd. */
export const getSupplierLedgerStatement = (supplierId: number, fromDate?: string, toDate?: string) =>
  api.get("/ledger-fund/supplier/statement", {
    params: { supplier_id: supplierId, ...statementParams(fromDate, toDate) },
  });

// ═════════════════════════════════════════════════════════════════════════════
// DATA TRANSFORMERS
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Transform API customer response to component format.
 * Handles API field names (total_sale / received_amount) and computes balance.
 */
export function transformCustomerLedgers(
  apiData: any[]
): CustomerLedger[] {
  if (!Array.isArray(apiData)) {
    return [];
  }

  return apiData.map((item) => {
    const totalSale = parseFloat(item.total_sale || 0);
    // received_total counts what was paid at the counter too; received_amount is Receipts only.
    const received = parseFloat(item.received_total ?? item.received_amount ?? 0);
    const returns = parseFloat(item.returns_total ?? 0);
    const other = parseFloat(item.other_total ?? 0);

    return {
      id: item.id,
      name: item.name || item.ledger_name || "Unknown",
      email: item.email,
      phone: item.phone,
      trn_no: item.trn_no,
      totalSale,
      returns,
      received,
      other,
      balance:
        item.balance !== undefined
          ? parseFloat(item.balance)
          : totalSale - returns - received + other,
    };
  });
}

/**
 * Transform API supplier response to component format.
 * Handles API field names (total_purchase / paid_amount) and computes balance.
 */
export function transformSupplierLedgers(
  apiData: any[]
): SupplierLedger[] {
  if (!Array.isArray(apiData)) {
    return [];
  }

  return apiData.map((item) => {
    const totalPurchase = parseFloat(item.total_purchase || 0);
    // paid_total counts what was paid at purchase too; paid_amount is Payments only.
    const paid = parseFloat(item.paid_total ?? item.paid_amount ?? 0);
    const returns = parseFloat(item.returns_total ?? 0);
    const other = parseFloat(item.other_total ?? 0);

    return {
      id: item.id,
      name: item.name || item.ledger_name || "Unknown",
      email: item.email,
      phone: item.phone,
      registration_no: item.registration_no,
      totalPurchase,
      returns,
      paid,
      other,
      balance:
        item.balance !== undefined
          ? parseFloat(item.balance)
          : totalPurchase - returns - paid + other,
    };
  });
}

// ═════════════════════════════════════════════════════════════════════════════
// EXPORT ALL
// ═════════════════════════════════════════════════════════════════════════════

export default {
  // Ledger Fund
  getCustomerLedgerFund,
  getSupplierLedgerFund,

  // Receipts
  getCustomerInvoices,
  createReceipt,
  getReceiptsByCustomer,
  getReceiptById,
  getReceiptSummary,
  cancelReceipt,

  // Payments
  getSupplierBills,
  createPayment,
  getPaymentsBySupplier,
  getPaymentById,
  getPaymentSummary,
  cancelPayment,

  // Transactions
  getCustomerCashTransactions,
  getCustomerCreditTransactions,
  getSupplierCashTransactions,
  getSupplierCreditTransactions,

  // Vouchers
  getCustomerVouchers,
  getSupplierVouchers,
  getLedgerVouchers,

  // Reports
  getCustomerLedgerReport,
  getSupplierLedgerReport,
  getCustomerLedgerStatement,
  getSupplierLedgerStatement,

  // Transformers
  transformCustomerLedgers,
  transformSupplierLedgers,

  // Constants
  PAYMENT_TYPES,
};
