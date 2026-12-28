import { getQuotationById } from "./quotationService";

export interface MergedQuotationItem {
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

export interface MergedSalesOrderPrefill {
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
  stock_location_id?: number;
  stock_location_name?: string;
  stock_location?: string;
  sales_ledger?: string;
  pricelist?: string;
  narration?: string;
  // The first quotation's customer reference starts the order's; it can be changed.
  customer_reference?: string;
  quotation_ids: number[];
  quotation_nos: string[];
  items: MergedQuotationItem[];
}

/**
 * Fetches each quotation by id and merges their header info + line items
 * into a single Sales Order prefill payload.
 *
 * Header fields are taken from the FIRST quotation in the list, since they
 * all belong to the same customer. Items from every selected quotation are
 * concatenated.
 */
export async function mergeQuotationsIntoSalesOrder(
  quotationIds: number[],
): Promise<MergedSalesOrderPrefill | null> {
  if (quotationIds.length === 0) return null;

  const responses = await Promise.all(
    quotationIds.map((id) => getQuotationById(id)),
  );
  const quotations = responses
    .map((res) => res?.data?.data ?? res?.data)
    .filter(Boolean);

  if (quotations.length === 0) return null;

  const first = quotations[0];

  const items: MergedQuotationItem[] = quotations.flatMap((q: any) =>
    (q.items || []).map((item: any) => ({
      product_id: item.product_id,
      product_name: item.product_name,
      product_code: item.product_code,
      qty: item.qty,
      unit: item.unit,
      rate: item.rate,
      discount_pct: item.discount_pct,
      tax_pct: item.tax_pct,
      tax_id: item.tax_id ?? null,
    })),
  );

  return {
    customer_id: first.customer_id,
    customer_name: first.customer_name,
    trn_no: first.trn_no,
    phone: first.phone,
    email: first.email,
    employee_id: first.employee_id,
    branch_id: first.branch_id,
    branch_name: first.branch_name,
    currency: first.currency,
    tax_mode: first.tax_mode,
    stock_location_id: first.stock_location_id,
    stock_location_name:
      first.stock_location_name ?? first.stock_location ?? first.store_location,
    stock_location: first.stock_location ?? first.stock_location_name,
    sales_ledger: first.sales_ledger,
    pricelist: first.pricelist,
    narration: first.narration,
    customer_reference: first.reference_no || undefined,
    quotation_ids: quotations.map((q: any) => q.id),
    quotation_nos: quotations.map((q: any) => q.quotation_no),
    items,
  };
}
