import api from "../../api/api";

// ─── Request Types ────────────────────────────────────────────────────────────

/** Mirrors backend schemas/billing/invoiceSchema.py :: InvoiceItemTaxComponentCreate */
export interface InvoiceItemTaxComponentCreate {
  tax_component_id?: number | null;
  component_name: string;
  component_code?: string | null;
  component_rate: number;
  component_amount: number;
  ledger_id?: number | null;
}

export interface InvoiceItemCreate {
  bundle_id?: number;
  bundle_instance_id?: string;
  bundle_name?: string;
  bundle_price?: number;
  // Offline POS bill only: the offers on this printed line (the server checks them against its own campaigns).
  promotion_snapshot?: Record<string, unknown>;
  /** Editing: the InvoiceItem.id this line was loaded from -- lets the
   *  backend keep a POSTED line's frozen Tax-on-Margin snapshot. */
  invoice_item_id?: number;
  kot_item_id?: number;
  product_id?: number;
  product_name: string;
  product_code?: string;
  qty: number;
  unit: string;
  rate: number;
  sales_unit_id?: number;
  package_content_qty?: string;
  discount_pct: number;
  server_offer_preview?: boolean;
  tax_id?: number | null;
  tax_pct: number;
  // Per-component tax breakdown (CGST/SGST/IGST/...) when the selected Tax
  // has Tax Components under it. Empty/omitted when it doesn't. Must be
  // forwarded from ProductTable — dropping it forces the posting engine
  // down the legacy rate-bucket path.
  components?: InvoiceItemTaxComponentCreate[];
  batch_id?: number;
  // Phase 3D — exact InventoryUnit ids (serial/IMEI physical units) this
  // line is selling. Undefined/omitted for a normal quantity-tracked
  // line. See src/components/Billing/SelectInventoryUnitsModal.tsx and
  // backend schemas/billing/invoiceSchema.py :: InvoiceItemCreate.unit_ids.
  unit_ids?: number[];
}

export type InvoiceSourceType =
  "sales_order" | "quotation" | "delivery_note" | "proforma" | "kot";

export interface InvoiceCreate {
  idempotency_key?: string;
  customer_id?: number;
  declined_offer_campaign_ids?: number[];
  selected_bundle_ids?: number[];
  customer_name?: string;
  trn_no?: string;
  bank_id?: number;
  phone?: string;
  email?: string;
  employee_id?: number;
  invoice_date?: string;
  branch_id?: number;
  branch_name?: string;
  // More Info fields
  series?: string;
  user_id?: number;
  credit_period?: number;
  sales_ledger?: string;
  pricelist?: string;
  price_list_id?: number;
  stock_location_id?: number;
  stock_location?: string;
  store_location?: string;
  currency?: string;
  tax_mode?: string;
  payment_method?: string;
  shift_id?: number;
  payments?: { mode: string; amount: number; bank_id?: number | null; uses_existing_ledger_credit?: boolean }[];
  discount_amount?: number;
  adjustment_amount?: number;
  // POS/KOT: server applies the company Round Off and ignores adjustment_amount.
  auto_round_off?: boolean;
  narration?: string;
  source_type?: InvoiceSourceType;
  source_id?: number;
  source_ids?: number[];
  source_no?: string;
  // Partial billing from KOT — [{ id: kot_item_id, billed_qty: number }].
  // Optional; absent → full billing (backward compat).
  kot_items?: { id: number; billed_qty: number }[];
  // Immediate Posting workflow: "draft" -> document only, no stock/ledger.
  // "posted" (default) -> full posting workflow.
  status?: "draft" | "posted";
  // Order-mode metadata (cover_count/token_number/delivery_address/
  // aggregator info) -- see models/billing/KotModel.py::order_meta_json.
  // Optional; when creating from a KOT and omitted, the backend copies
  // it across from the source KOT automatically.
  order_meta_json?: Record<string, unknown>;
  items: InvoiceItemCreate[];
}

// ─── Response Types ───────────────────────────────────────────────────────────

export interface InvoiceItemOut {
  id: number;
  bundle_id?: number;
  bundle_instance_id?: string;
  bundle_name?: string;
  bundle_price?: number;
  promotion_snapshot?: { auto_inserted?: boolean; is_reward?: boolean; campaign_name?: string;
    promotion_type?: string; promotions?: Record<string, unknown>[] } | null;
  components?: InvoiceItemTaxComponentCreate[];
  offer_campaign_id?: number | null;
  product_id?: number;
  product_name: string;
  product_code?: string;
  qty: number;
  unit: string;
  rate: number;
  mrp?: number | null;          // saved MRP per billed unit
  entered_qty?: string | null;
  entered_unit_id?: number | null;
  entered_unit_name?: string | null;
  base_unit_id?: number | null;
  conversion_factor?: string | null;
  base_qty?: string | null;
  package_content_qty?: string | null;
  entered_rate?: string | null;
  base_unit_cost?: string | null;
  amount: number;
  discount_pct: number;
  discount_amt: number;
  tax_id?: number | null;
  tax_pct: number;
  tax_amt: number;
  total: number;
  batch_id?: number | null;
  batch_no?: string | null;       // resolved server-side for display
  tracking_mode?: string | null;  // product's quantity/serial/imei mode
  // Phase 3D — InventoryUnit ids actually SOLD on this line (empty for a
  // normal quantity-tracked line, populated only once the invoice is
  // posted).
  unit_ids?: number[];
  // Phase 3D — the raw selection as submitted (draft or posted), used to
  // rehydrate the unit picker when reopening an invoice for edit.
  selected_unit_ids?: number[] | null;
  /** Exact devices on this line (IMEI / serial, warranty), when the product is unit tracked. */
  inventory_units?: {
    id: number; imei1?: string | null; imei2?: string | null; serial_number?: string | null;
    warranty_end?: string | null;
  }[];
  // Tax-on-Margin snapshot (frozen server-side at line calculation).
  is_tax_on_margin?: boolean;
  cost_basis?: number | null;   // per-unit acquisition cost
  taxable_base?: number | null; // total taxable base of the line
}

export interface InvoiceOut {
  expiryWarnings?: string[];
  id: number;
  admin_id: number;
  invoice_no: string | null;   // null while draft; assigned on post
  series_id?: number | null;
  invoice_date: string;
  customer_id?: number;
  customer_name?: string;
  trn_no?: string;
  phone?: string;
  email?: string;
  employee_id?: number;
  branch_id?: number;
  branch_name?: string;
  series?: string;
  user_id?: number;
  credit_period?: number;
  sales_ledger?: string;
  pricelist?: string;
  price_list_id?: number;
  stock_location_id?: number;
  stock_location?: string;
  store_location?: string;
  currency: string;
  tax_mode: string;
  // Immutable historical tax-country snapshot (models/billing/
  // invoiceModel.py's Invoice.tax_country) -- stamped once at first
  // posting, NULL for drafts and for invoices posted before this field
  // existed. Print callers should prefer this over the live company
  // profile's country -- see utils/taxLabels.ts::resolvePrintTaxProfile.
  tax_country?: string | null;
  // Frozen india/uae/generic classification, stamped alongside
  // tax_country. Prefer THIS field for print resolution -- pass it as
  // resolvePrintTaxProfile's documentTaxProfileKey.
  tax_profile_key?: string | null;
  payment_method: string;
  bank_id?: number | null;   // single-mode BANK settlement bank
  payments?: { mode: string; amount: number; bank_id?: number | null; uses_existing_ledger_credit?: boolean }[];
  sub_total: number;
  tax_amount: number;
  discount_amount: number;
  adjustment_amount: number;
  grand_total: number;
  narration?: string;
  status: string;
  posted_at?: string | null;
  posted_by?: string | null;
  source_type?: InvoiceSourceType;
  source_id?: number;
  source_ids?: number[];
  source_no?: string;
  created_at: string;
  items: InvoiceItemOut[];
}

// ─── API Calls ────────────────────────────────────────────────────────────────

export const getNextInvoiceNo = () => api.get("/sale/next-no");

/** `config.timeout` in milliseconds (none by default). */
export const createInvoice = (data: InvoiceCreate, config?: { timeout?: number }) => api.post("/sale", data, config);

export const updateInvoice = (id: number, data: InvoiceCreate) =>
  api.put(`/sale/${id}`, data);

export const getAllInvoices = (params?: { limit?: number; offset?: number }) =>
  api.get("/sale", { params });

export const getInvoiceById = (id: number) => api.get(`/sale/${id}`);

export const postInvoice = (id: number) => api.put(`/sale/${id}/post`);

export const payInvoice = (id: number) => api.put(`/sale/${id}/pay`);

// Admin only; the reason is kept in the activity log.
export const cancelInvoice = (id: number, reason: string) => api.put(`/sale/${id}/cancel`, { reason });

// ─── Drafts ─────────────────────────────────────────────────────────────────

export const getInvoiceDrafts = () => api.get("/sale/drafts");

export const deleteDraftInvoice = (id: number) =>
  api.delete(`/sale/${id}/draft`);

export const getInvoiceSummary = () => api.get("/sale/summary");

/**
 * Prefill an Invoice from a single source document — Sales Order,
 * Quotation, Delivery Note, or KOT (single-select only).
 */
export const getInvoiceFromSource = (
  sourceType: InvoiceSourceType,
  sourceId: number,
) =>
  api.get("/sale/from-source", {
    params: { source_type: sourceType, source_id: sourceId },
  });

/** Lookups used by the "Create Invoice From" modal, one per source type. */
export const getSalesOrdersByCustomer = (customerId: number) =>
  api.get("/sale/sales-orders-by-customer", {
    params: { customer_id: customerId },
  });

export const getDeliveryNotesByCustomer = (customerId: number) =>
  api.get("/sale/delivery-notes-by-customer", {
    params: { customer_id: customerId },
  });

export const getKotsByCustomer = (customerId: number) =>
  api.get("/sale/kots-by-customer", { params: { customer_id: customerId } });
