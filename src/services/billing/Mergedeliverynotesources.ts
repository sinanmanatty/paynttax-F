import { getDeliveryNoteFromSource } from "./deliveryNoteService";

export interface MergedDeliveryNoteItem {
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

export interface MergedDeliveryNotePrefill {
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
  source_type: "sales_order" | "quotation";
  source_ids: number[];
  source_nos: string[];
  items: MergedDeliveryNoteItem[];
}

/**
 * Fetches and merges one or more source documents (Sales Orders OR
 * Quotations — same type only) into a single Delivery Note prefill
 * payload. The backend does the merge; this just unwraps the response.
 */
export async function mergeSourcesIntoDeliveryNote(
  sourceType: "sales_order" | "quotation",
  sourceIds: number[],
): Promise<MergedDeliveryNotePrefill | null> {
  if (sourceIds.length === 0) return null;

  const res = await getDeliveryNoteFromSource(sourceType, sourceIds);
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
    source_ids: data.source_ids,
    source_nos: data.source_nos,
    items: data.items,
  };
}
