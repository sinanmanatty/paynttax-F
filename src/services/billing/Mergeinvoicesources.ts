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
  /** Quotations and sales orders store the unit by name only; the invoice finds the item's configured unit by it. */
  unit_by_name?: boolean;
  /** Delivery note and proforma: an unmatched unit name must not be read as the base unit. */
  unit_required?: boolean;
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
    // Without this, "1 Box" would be invoiced (and taken from stock) as 1 base unit at the price of a box.
    items: sourceType === "quotation" || sourceType === "sales_order"
      || sourceType === "delivery_note" || sourceType === "proforma"
      ? (data.items || []).map((item: InvoiceSourceItem) => ({
          ...item, unit_by_name: true,
          ...(sourceType === "delivery_note" || sourceType === "proforma" ? { unit_required: true } : {}),
        }))
      : data.items,
  };
}
