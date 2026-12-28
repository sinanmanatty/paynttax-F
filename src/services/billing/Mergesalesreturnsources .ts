import {
  getSalesReturnFromSource,
  type SalesReturnSourceType,
} from "./salesReturnService";
import type { RefundTender } from "../../pages/billing/walkInRefund";
import { chargeFromSource, type ReturnCharge } from "../../pages/billing/returnCharges";

// Shape consumed directly by SalesReturnPage's setFormState / prefillItems.
// Mirrors loadInvoiceFromSource's return shape from Mergeinvoicesources.ts.
export interface LoadedSalesReturnSource {
  customer_id: number | null;
  customer_name: string;
  trn_no: string;
  phone: string;
  email: string;
  employee_id: number | null;
  branch_id: number | null;
  branch_name: string;
  stock_location_id: number | null;
  currency: string;
  tax_mode: string;
  source_type: SalesReturnSourceType;
  source_id: number;
  source_no: string;
  /** The bill has no customer account: its return is paid back, not credited. */
  walk_in: boolean;
  refund_tenders: RefundTender[];
  /** POS charges on the bill (packaging, service charge, a government fee): paid back by amount, apart from the items. */
  charges: ReturnCharge[];
  /** Names of other source lines with no item (an open item, a fee from before charge types); they cannot be returned. */
  left_out_lines: string[];
  items: Array<{
    product_id: number | null;
    product_name: string;
    product_code: string | null;
    qty: number;
    original_qty?: number;
    returned_qty?: number;
    remaining_qty?: number;
    unit: string;
    rate: number;
    discount_pct: number;
    tax_id: number | null;
    tax_pct: number;
    tracking_mode: "quantity" | "serial" | "imei";
    // Offer Campaigns V1 -- echoed by GET /sales-return/from-source
    // (repository/billing/salesReturnRepository.py::
    // get_sales_return_from_source) for a source_type="invoice" return
    // only. Must be carried through to the create/update payload
    // unchanged so the backend can reverse this exact InvoiceItem's
    // offer usage -- see salesReturnService.ts::SalesReturnItemCreate.
    source_invoice_item_id: number | null;
    // Tax-on-Margin snapshot of the original invoice line (preview only;
    // backend re-reads it from source_invoice_item_id on save).
    is_tax_on_margin?: boolean;
    cost_basis?: number | null;
    // Per-unit share of the source invoice's header discount (preview only).
    header_discount_per_unit?: number;
    entered_unit_name?: string | null;
    conversion_factor?: string | number | null;
    package_content_qty?: string | null;
    base_unit_cost?: string | number | null;
    batch_allocations?: Array<{ batch_id: number; base_qty: string; unit_cost?: string }>;
  }>;
}

export async function loadSalesReturnFromSource(
  sourceType: SalesReturnSourceType,
  sourceId: number
): Promise<LoadedSalesReturnSource | null> {
  const res = await getSalesReturnFromSource(sourceType, sourceId);
  const data = res?.data?.data;
  if (!data) return null;

  // The item table and the save take lines that have an item, and the charges take theirs. Loading any other line would
  // show a refund total larger than what gets posted.
  const rows: any[] = data.items ?? [];

  return {
    customer_id: data.customer_id ?? null,
    customer_name: data.customer_name ?? "",
    trn_no: data.trn_no ?? "",
    phone: data.phone ?? "",
    email: data.email ?? "",
    employee_id: data.employee_id ?? null,
    branch_id: data.branch_id ?? null,
    branch_name: data.branch_name ?? "",
    stock_location_id: data.stock_location_id ?? null,
    // Never force a currency here: blank lets the page fall back to the tenant currency / backend resolver.
    currency: data.currency ?? "",
    tax_mode: data.tax_mode ?? "exclusive",
    source_type: data.source_type,
    source_id: data.source_id,
    source_no: data.source_no ?? "",
    walk_in: data.source_type === "invoice" && data.customer_id == null,
    refund_tenders: data.refund_tenders ?? [],
    charges: rows.filter((i) => i.charge).map(chargeFromSource),
    left_out_lines: rows.filter((i) => !i.product_id && !i.charge).map((i) => String(i.product_name || "Unnamed line")),
    items: rows.filter((i) => i.product_id).map((i: any) => ({
      product_id: i.product_id ?? null,
      product_name: i.product_name,
      product_code: i.product_code ?? null,
      qty: Number(i.qty ?? 0),
      original_qty: i.original_qty == null ? undefined : Number(i.original_qty),
      returned_qty: i.returned_qty == null ? undefined : Number(i.returned_qty),
      remaining_qty: i.remaining_qty == null ? undefined : Number(i.remaining_qty),
      unit: i.unit ?? "Nos",
      rate: Number(i.rate ?? 0),
      discount_pct: Number(i.discount_pct ?? 0),
      // Issue 1 fix: was dropped here, so every source-hydrated Sales
      // Return row lost tax_id → couldn't resolve CGST/SGST components
      // (ProductTable's componentsByTax[tax_id] lookup needs a real id).
      tax_id: i.tax_id ?? null,
      tax_pct: Number(i.tax_pct ?? 0),
      tracking_mode: i.tracking_mode ?? "quantity",
      // Offer Campaigns V1 fix: this was dropped here too (same class of
      // bug as the tax_id fix above) -- the backend already returns it
      // (get_sales_return_from_source), so every "return from invoice"
      // flow silently lost the ability to reverse offer usage at all.
      source_invoice_item_id: i.source_invoice_item_id ?? null,
      is_tax_on_margin: Boolean(i.is_tax_on_margin),
      cost_basis: i.cost_basis ?? null,
      header_discount_per_unit: Number(i.header_discount_per_unit ?? 0),
    })),
  };
}
