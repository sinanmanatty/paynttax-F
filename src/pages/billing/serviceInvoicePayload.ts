// Service Invoice form state -> POST /service-invoice payload, plus the
// retry-safe idempotency key. Pure: unit-tested in serviceInvoicePayload.test.ts.
//
// The payload mirrors backend schemas/billing/serviceInvoiceSchema.py
// (extra="forbid"): no client totals, tax components, batches or sources. The
// server recalculates tax, discount allocation and the grand total.
import type {
  ServiceInvoiceCreate,
  ServiceInvoiceItemCreate,
  ServiceInvoicePaymentCreate,
} from "../../services/billing/serviceInvoiceService";
import {
  buildInvoicePaymentPayload,
  type InvoicePaymentSplit,
} from "./invoicePaymentMapping";
import { formatMoney } from "../../utils/currency";
import { paymentSlack } from "../../utils/money";

export type ServiceFormItem = {
  product_id?: number;
  product_name?: string;
  product_code?: string;
  qty?: number;
  unit?: string;
  rate?: number;
  discount_pct?: number;
  tax_id?: number | null;
  tax_pct?: number;
  scope?: string;
};

type ServiceFormState = Record<string, unknown>;

const clean = (value: unknown): string | undefined => {
  const text = String(value ?? "").trim();
  return text ? text : undefined;
};

const creditPeriod = (value: unknown): number | undefined => {
  if (value === "" || value === null || value === undefined) return undefined;
  const days = Math.trunc(Number(value));
  return Number.isFinite(days) && days >= 0 ? days : undefined;
};

export function isValidServiceItem(item: ServiceFormItem): boolean {
  return Number(item.product_id || 0) !== 0 && Number(item.qty || 0) > 0;
}

export function buildServiceInvoiceItems(items: ServiceFormItem[]): ServiceInvoiceItemCreate[] {
  return items.filter(isValidServiceItem).map((item) => ({
    product_id: Number(item.product_id),
    product_name: String(item.product_name || "").trim() || `Item ${item.product_id}`,
    product_code: clean(item.product_code),
    scope_of_service: clean(item.scope),
    qty: Number(item.qty),
    unit: String(item.unit || "Nos"),
    rate: Number(item.rate || 0),
    discount_pct: Number(item.discount_pct || 0),
    tax_id: Number(item.tax_id) > 0 ? Number(item.tax_id) : null,
    tax_pct: Number(item.tax_pct || 0),
  }));
}

/** Split payments in the exact shape the backend accepts. A flagged
 *  "use existing ledger credit" split is NOT part of the Service Invoice
 *  contract, so it is refused here instead of being silently dropped. */
export function buildServiceInvoicePayments(formState: ServiceFormState) {
  const mapped = buildInvoicePaymentPayload({
    payment_method: formState.payment_method as string | undefined,
    bank_id: (formState.bank_id as number | null | undefined) ?? null,
    payments: (formState.payments as InvoicePaymentSplit[] | undefined) || [],
  });
  if (mapped.payments.some((p) => (p as ServiceInvoicePaymentCreate).uses_existing_ledger_credit)) {
    throw new Error("Using existing customer credit is not supported on a Service Invoice.");
  }
  return {
    payment_method: String(mapped.payment_method || "CREDIT").toUpperCase(),
    bank_id: mapped.bank_id ? Number(mapped.bank_id) : undefined,
    payments: mapped.payments.map((p) => ({
      mode: p.mode,
      amount: Number(p.amount),
      bank_id: p.bank_id ?? null,
    })),
  };
}

export function buildServiceInvoicePayload(input: {
  idempotencyKey: string;
  formState: ServiceFormState;
  invoiceDate: string;
  items: ServiceFormItem[];
  discountAmount: number;
  adjustmentAmount: number;
}): ServiceInvoiceCreate {
  const { formState } = input;
  const payment = buildServiceInvoicePayments(formState);
  return {
    idempotency_key: input.idempotencyKey,
    invoice_date: input.invoiceDate,
    customer_id: Number(formState.customer_id),
    customer_name: clean(formState.customer_name),
    trn_no: clean(formState.trn_no),
    phone: clean(formState.phone),
    email: clean(formState.email),
    // More Info > Employee. Backend rejects an omitted selection.
    employee_id: Number(formState.employee_id) > 0 ? Number(formState.employee_id) : undefined,
    // More Info > Credit Period (days). Omitted when blank.
    credit_period: creditPeriod(formState.credit_period),
    currency: clean(formState.currency),
    tax_mode: formState.tax_mode === "inclusive" ? "inclusive" : "exclusive",
    ...payment,
    discount_amount: Number(input.discountAmount) || 0,
    adjustment_amount: Number(input.adjustmentAmount) || 0,
    narration: clean(formState.narration),
    items: buildServiceInvoiceItems(input.items),
  };
}

/** Keys of every field the backend schema accepts (kept in sync with
 *  schemas/billing/serviceInvoiceSchema.py; pinned by the payload test). */
export const SERVICE_INVOICE_REQUEST_FIELDS = [
  "idempotency_key", "invoice_date", "customer_id", "customer_name", "trn_no", "phone", "email",
  "employee_id", "credit_period", "currency", "tax_mode", "payment_method", "bank_id", "payments",
  "discount_amount", "adjustment_amount", "narration", "items",
] as const;
export const SERVICE_INVOICE_ITEM_FIELDS = [
  "product_id", "product_name", "product_code", "scope_of_service", "qty", "unit", "rate",
  "discount_pct", "tax_id", "tax_pct",
] as const;
export const SERVICE_INVOICE_PAYMENT_FIELDS = [
  "mode", "amount", "bank_id", "uses_existing_ledger_credit",
] as const;

/** Local check before a request is sent; null when the form can be submitted. */
export function validateServiceInvoiceForm(input: {
  customerId: unknown;
  items: ServiceFormItem[];
  payments: { amount: number }[] | undefined;
  grandTotal: number;
}): string | null {
  if (!Number(input.customerId)) return "Please select a Customer";
  if (input.items.filter(isValidServiceItem).length === 0) return "Please add at least one service";
  if (!(Number(input.grandTotal) > 0)) return "Grand Total must be greater than zero";
  const splits = input.payments || [];
  if (splits.length > 0) {
    const paid = splits.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    if (Math.abs(paid - input.grandTotal) > paymentSlack()) {
      return `Split payments (${formatMoney(paid)}) must equal Grand Total (${formatMoney(input.grandTotal)})`;
    }
  }
  return null;
}

// ─── Idempotency ─────────────────────────────────────────────────────────────

export type SubmissionAttempt = { key: string; fingerprint: string };

/** Stable JSON of the payload without its key (object keys sorted). */
export function payloadFingerprint(payload: Omit<ServiceInvoiceCreate, "idempotency_key"> | ServiceInvoiceCreate): string {
  const rest = { ...(payload as Record<string, unknown>) };
  delete rest.idempotency_key;
  const sort = (value: unknown): unknown =>
    Array.isArray(value) ? value.map(sort)
      : value && typeof value === "object"
        ? Object.fromEntries(Object.entries(value as Record<string, unknown>)
          .filter(([, v]) => v !== undefined)
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .map(([k, v]) => [k, sort(v)]))
        : value;
  return JSON.stringify(sort(rest));
}

/**
 * One key per logical save attempt. A retry of the SAME payload (double click,
 * network error, timeout) reuses the key, so the server returns the invoice it
 * already created instead of a second one. A changed payload is a different
 * invoice, so it gets a new key (the server would reject a reused key with
 * different content). Cleared on confirmed success and on Reset.
 */
export function attemptFor(
  previous: SubmissionAttempt | null,
  payloadWithoutKey: Omit<ServiceInvoiceCreate, "idempotency_key">,
  newKey: () => string,
): SubmissionAttempt {
  const fingerprint = payloadFingerprint(payloadWithoutKey);
  return previous && previous.fingerprint === fingerprint
    ? previous
    : { key: newKey(), fingerprint };
}

/** Backend "CODE: message" details read better without the internal code. */
export function serviceInvoiceErrorText(detail: string): string {
  return detail.replace(/^SERVICE_INVOICE_[A-Z_]+:\s*/, "").replace(/^INVOICE_[A-Z_]+:\s*/, "");
}
