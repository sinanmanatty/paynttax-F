import api from "../../api/api";
import type { InvoiceItemOut, InvoiceOut } from "./invoiceService";

// ─── Request types ───────────────────────────────────────────────────────────
// Mirrors backend schemas/billing/serviceInvoiceSchema.py. The backend rejects
// unknown fields (extra="forbid") and recalculates every amount itself, so
// this contract carries NO totals, components, batches, serials or sources.

export interface ServiceInvoicePaymentCreate {
  mode: string;
  amount: number;
  bank_id?: number | null;
  uses_existing_ledger_credit?: boolean;
}

export interface ServiceInvoiceItemCreate {
  product_id: number;
  product_name: string;
  product_code?: string;
  scope_of_service?: string;
  qty: number;
  unit: string;
  rate: number;
  discount_pct: number;
  tax_id?: number | null;
  tax_pct: number;
}

export interface ServiceInvoiceCreate {
  idempotency_key: string;
  invoice_date?: string;
  customer_id: number;
  customer_name?: string;
  trn_no?: string;
  phone?: string;
  email?: string;
  employee_id?: number;
  credit_period?: number;
  currency?: string;
  tax_mode: "exclusive" | "inclusive";
  payment_method: string;
  bank_id?: number;
  payments: ServiceInvoicePaymentCreate[];
  discount_amount: number;
  adjustment_amount: number;
  narration?: string;
  items: ServiceInvoiceItemCreate[];
}

// ─── Response types ──────────────────────────────────────────────────────────

export type ServiceInvoicePaymentStatus = "paid" | "partial" | "unpaid" | "unknown";

export interface ServiceInvoiceItemOut extends InvoiceItemOut {
  scope_of_service?: string | null;
}

export interface ServiceInvoiceOut extends Omit<InvoiceOut, "items"> {
  document_kind: "service";
  items: ServiceInvoiceItemOut[];
  /** Ledger-proven (same rule the Receipt workflow uses); null when unknown. */
  paid_amount: number | null;
  balance_due: number | null;
  payment_status: ServiceInvoicePaymentStatus;
}

export interface ServiceInvoiceListParams {
  limit?: number;
  offset?: number;
  from_date?: string;
  to_date?: string;
  customer_id?: number;
}

// ─── API calls ───────────────────────────────────────────────────────────────

export const createServiceInvoice = (data: ServiceInvoiceCreate) =>
  api.post("/service-invoice", data);

export const getServiceInvoices = (params?: ServiceInvoiceListParams) =>
  api.get("/service-invoice", { params });

/** Advisory preview only -- the number is assigned (and locked) on save. */
export const getNextServiceInvoiceNo = () => api.get("/service-invoice/next-no");

export const getServiceInvoiceById = (id: number) => api.get(`/service-invoice/${id}`);

/** Every page of the (tenant + branch scoped) list for a date range. */
export async function getAllServiceInvoices(
  range: { from_date?: string; to_date?: string },
  pageSize = 200,
): Promise<ServiceInvoiceOut[]> {
  const rows: ServiceInvoiceOut[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const res = await getServiceInvoices({ ...range, limit: pageSize, offset });
    const page: ServiceInvoiceOut[] = res.data?.data ?? [];
    rows.push(...page);
    const total = Number(res.data?.total ?? rows.length);
    if (page.length < pageSize || rows.length >= total) return rows;
  }
}
