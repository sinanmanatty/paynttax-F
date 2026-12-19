import { formatMoney } from "../../utils/currency";
import { paymentSlack } from "../../utils/money";

// Sales Invoice payment state <-> API mapping for the billing page. Pure:
// unit-tested in invoicePaymentMapping.test.ts.
//
// The saved invoice-level bank (single-mode BANK) and every split's own bank
// (MULTIPLE) must survive load -> save -> post unchanged: a loaded document
// never inherits the PaymentSection default (primary) bank.
export type InvoicePaymentSplit = {
  id: number;
  mode: string;
  amount: number;
  bank_id?: number | null;
  uses_existing_ledger_credit?: boolean;
};

type LoadedInvoicePayment = {
  payment_method?: string | null;
  bank_id?: number | null;
  payments?: InvoicePaymentSplit[] | null;
};

type PaymentFormState = {
  payment_method?: string;
  bank_id?: number | null;
  payments?: InvoicePaymentSplit[];
};

const isBankSplit = (mode: string) => mode.trim().toUpperCase() === "BANK";

/** Form-state payment fields for a loaded invoice / draft (GET /sale/{id}). */
export function mapInvoicePaymentForEdit(loaded: LoadedInvoicePayment) {
  return {
    payment_method: loaded.payment_method || "CASH",
    bank_id: loaded.bank_id ?? null,
    payments: loaded.payments || [],
  };
}

/** Payment fields of the create/update payload. */
export function buildInvoicePaymentPayload(formState: PaymentFormState) {
  const splits = formState.payments || [];
  return {
    payment_method:
      splits.length > 1 ? "MULTIPLE"
        : splits.length === 1 ? splits[0].mode
          : (formState.payment_method || "CASH"),
    // Only meaningful for the single-mode BANK path -- split payments carry
    // their bank per split, and no other mode (CASH / CREDIT / UPI / CARD /
    // any payment-mode ledger) ever sends a bank, stale or not.
    bank_id: splits.length === 0 && isBankSplit(formState.payment_method || "")
      ? (formState.bank_id || undefined)
      : undefined,
    // Split-specific bank routing: a BANK split carries the bank it settles
    // through (picked in MultiplePaymentModal); other modes send null.
    payments: splits.map((p) => ({
      mode: p.mode,
      amount: p.amount,
      bank_id: isBankSplit(p.mode) ? p.bank_id ?? null : null,
      ...(p.mode.trim().toUpperCase() === "CREDIT" && p.uses_existing_ledger_credit
        ? { uses_existing_ledger_credit: true } : {}),
    })),
  };
}

/** Error text when the splits no longer add up to the grand total, else null. */
export function splitPaymentMismatch(splits: InvoicePaymentSplit[] | undefined, grandTotal: number): string | null {
  if (!splits || splits.length === 0) return null;
  const paid = splits.reduce((s, p) => s + p.amount, 0);
  if (Math.abs(paid - grandTotal) <= paymentSlack()) return null;
  return `Split payments (${formatMoney(paid)}) must equal Grand Total (${formatMoney(grandTotal)})`;
}
