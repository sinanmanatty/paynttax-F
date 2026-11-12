import { getInvoiceFromSource, type InvoiceSourceType } from "./invoiceService";

export interface InvoiceSourceItem {
  product_id?: number;
  product_name: string;
  product_code?: string;
  qty: number;
  unit: string;
  rate: number;
  discount_pct: number;
  tax_pct: number;
  tax_id?: number | null;
}

export interface InvoiceSourcePrefill {
  customer_id: number;
  customer_name?: string;
  trn_no?: string;
  phone?: string;
  email?: string;
  employee_id?: number;
  branch_id?: number;
  branch_name?: string;
  currency?: string;
  tax_mode?: string;
  source_type: InvoiceSourceType;
  source_id: number;
  source_no?: string;
  items: InvoiceSourceItem[];
}

/**
 * Fetches a single source document (Sales Order, Quotation, Delivery Note,
 * or KOT) and returns it in the shape the Invoice form/table expects.
 * Single-select only — no merging across multiple documents.
 */
export async function loadInvoiceFromSource(
  sourceType: InvoiceSourceType,
  sourceId: number,
): Promise<InvoiceSourcePrefill | null> {
  const res = await getInvoiceFromSource(sourceType, sourceId);
  const data = res?.data?.data;
  if (!data) return null;

  return {
    customer_id: data.customer_id,
    customer_name: data.customer_name,
    trn_no: data.trn_no,
    phone: data.phone,
    email: data.email,
    employee_id: data.employee_id,
    branch_id: data.branch_id,
    branch_name: data.branch_name,
    currency: data.currency,
    tax_mode: data.tax_mode,
    source_type: data.source_type,
    source_id: data.source_id,
    source_no: data.source_no,
    items: data.items,
  };
}
