// NOTE: adjust this import to match whatever axios instance invoiceService.ts
// actually imports (e.g. "../axiosInstance" or "../../lib/api"). Kept as a
// relative guess here so the file is self-contained.
import api from "../../api/api";

// ─── Types ─────────────────────────────────────────────────────────────────

export type SalesReturnSourceType = "invoice" | "delivery_note";

/** Mirrors backend schemas/billing/salesReturnSchema.py :: SalesReturnItemTaxComponentCreate */
export interface SalesReturnItemTaxComponentCreate {
    tax_component_id?: number | null;
    component_name: string;
    component_code?: string | null;
    component_rate: number;
    component_amount: number;
    ledger_id?: number | null;
}

export interface SalesReturnItemCreate {
    product_id?: number | null;
    product_name: string;
    product_code?: string | null;
    qty: number;
    unit?: string;
    rate: number;
    discount_pct?: number;
    tax_id?: number | null;
    tax_pct?: number;
    // Per-component tax breakdown, same convention as InvoiceItemCreate.
    components?: SalesReturnItemTaxComponentCreate[];
    batch_id?: number;
    // Offer Campaigns V1 -- the exact InvoiceItem this return line reverses
    // offer usage for, if any (repository/billing/salesReturnRepository.py
    // :: _reverse_offer_usage_on_return). Mirrors backend schemas/billing/
    // salesReturnSchema.py :: SalesReturnItemCreate.source_invoice_item_id.
    // Only meaningful for a "from invoice" return -- populated server-side
    // by GET /sales-return/from-source and must be carried through
    // unchanged, never computed/guessed client-side. Omitted (undefined)
    // for a manual/unlinked return line.
    source_invoice_item_id?: number | null;
    // Phase 3E.2 -- which exact physical InventoryUnit this line returns.
    // Required for a serial/IMEI-tracked product (qty must be exactly 1);
    // omitted for a normal quantity-tracked product -- existing behavior
    // unchanged. Mirrors backend schemas/billing/salesReturnSchema.py ::
    // SalesReturnItemCreate.inventory_unit_id.
    inventory_unit_id?: number | null;
}

// Phase 3E.2 -- the shape a return line comes back as from GET
// /sales-return/{id} / the create/update response, extending
// SalesReturnItemCreate with server-assigned/read-only fields.
export interface SalesReturnItemResponse extends SalesReturnItemCreate {
    id: number;
    // Set on a POS charge of the bill that is paid back: income, or a fee collected for others. null for goods.
    charge_treatment?: "income" | "liability" | null;
    amount: number;
    discount_amt: number;
    tax_amt: number;
    total: number;
    // Frozen taxable base for this line (repository/billing/
    // salesReturnRepository.py::_serialize) -- the tax-exclusive base for
    // a normal line, the reversed margin for a linked Tax-on-Margin line.
    // Populated for every line, not only margin ones (print mapping fix,
    // 2026-09-24). null only for pre-taxable_base-column legacy rows.
    taxable_base?: number | null;
    is_tax_on_margin?: boolean;
    // Live InventoryUnit.status for this line's unit at read time --
    // "returned" (still pending inspection), "available" / "damaged" /
    // "warranty" (already resolved), or null for a normal
    // quantity-tracked line. Drives the inspection UI (PART 7): only a
    // "returned" line is still actionable.
    unit_status?: string | null;
    // Phase 3E.2 PART 7 -- this line's unit identifiers, for the
    // inspection UI to display without a second fetch. null for a
    // normal quantity-tracked line.
    unit_serial_number?: string | null;
    unit_imei1?: string | null;
    unit_imei2?: string | null;
    tracking_mode?: "quantity" | "serial" | "imei" | string;
}

export interface SalesReturnCreate {
    idempotency_key?: string;
    customer_id?: number | null;
    customer_name?: string;
    trn_no?: string;
    phone?: string;
    email?: string;
    employee_id?: number | null;
    return_date?: string;
    branch_id?: number | null;
    branch_name?: string;
    stock_location_id?: number | null;
    // UOM v3 S10: stock enters only through physical receipts (RETURN_RECEIPTS feature on).
    receipt_mode?: boolean;
    currency?: string;
    tax_mode?: string;
    // Historical settlement codes remain readable. New returns: CREDIT_NOTE (customer account), or ORIGINAL for a
    // walk-in bill, where the server pays back the way the bill was paid.
    refund_method?: string;
    payments?: { mode: string; amount: number; bank_id?: number | null }[];
    discount_amount?: number;
    adjustment_amount?: number;
    reason?: string;
    narration?: string;
    series?: string;
    user_id?: number;
    sales_ledger?: string;
    pricelist?: string;
    source_type?: SalesReturnSourceType | null;
    source_id?: number | null;
    source_no?: string | null;
    // Immediate Posting workflow: "draft" -> document only, no stock.
    // "posted" (default) -> full posting workflow.
    status?: "draft" | "posted";
    items: SalesReturnItemCreate[];
}

// ─── Endpoints ───────────────────────────────────────────────────────────────

export const getNextReturnNo = () =>
    api.get("/sales-return/next-no");

export const createSalesReturn = (data: SalesReturnCreate) =>
    api.post("/sales-return", data);

export const updateSalesReturn = (returnId: number, data: SalesReturnCreate) =>
    api.put(`/sales-return/${returnId}`, data);

export const getAllSalesReturns = () =>
    api.get("/sales-return");

export const getSalesReturnById = (returnId: number) =>
    api.get(`/sales-return/${returnId}`);

export const getSalesReturnFromSource = (
    sourceType: SalesReturnSourceType,
    sourceId: number
) =>
    api.get("/sales-return/from-source", {
        params: { source_type: sourceType, source_id: sourceId },
    });

export const getInvoicesByCustomer = (customerId: number) =>
    api.get("/sales-return/invoices-by-customer", {
        params: { customer_id: customerId },
    });

export const getDeliveryNotesByCustomer = (customerId: number) =>
    api.get("/sales-return/delivery-notes-by-customer", {
        params: { customer_id: customerId },
    });
    
export const postSalesReturn = (returnId: number) =>
  api.put(`/sales-return/${returnId}/post`);

export const refundSalesReturn = (returnId: number) =>
  api.put(`/sales-return/${returnId}/refund`);

export const cancelSalesReturn = (returnId: number) =>
  api.put(`/sales-return/${returnId}/cancel`);

export const getSalesReturnSummary = () =>
    api.get("/sales-return/summary");

// ─── Drafts ─────────────────────────────────────────────────────────────────

export const getSalesReturnDrafts = () =>
    api.get("/sales-return/drafts");

export const deleteDraftSalesReturn = (returnId: number) =>
    api.delete(`/sales-return/${returnId}/draft`);

// ─── Phase 3E.1: Inspection ─────────────────────────────────────────────────

export type SalesReturnInspectionResolution = "AVAILABLE" | "DAMAGED" | "WARRANTY";

export const inspectSalesReturn = (
    returnId: number,
    resolution: SalesReturnInspectionResolution
) => api.post(`/sales-return/${returnId}/inspect`, { resolution });

// ─── Phase 3E.2: No-bill return by IMEI / Serial ────────────────────────────

/**
 * Lookup-only -- resolves an exact IMEI1/IMEI2/serial to a SOLD
 * InventoryUnit eligible for a customer return, along with its product,
 * original sale, and customer information. Creates nothing. The backend
 * (repository/inventory/inventoryUnitRepository.py::
 * lookup_returnable_unit_by_identifier) raises a 404/409 with a clear
 * reason for every ineligible case (unknown identifier, wrong tenant,
 * wrong status, no valid sale relationship) -- callers should surface
 * error.response.data.detail on failure.
 */
export const lookupSalesReturnUnitByIdentifier = (identifier: string) =>
    api.get("/sales-return/lookup-by-unit", { params: { identifier } });

export interface NoBillSalesReturnCreate {
    identifier: string;
    refund_method?: "CREDIT_NOTE" | "CASH";
    reason?: string;
    narration?: string;
    return_date?: string;
    stock_location_id?: number | null;
    series?: string;
    user_id?: number;
    sales_ledger?: string;
    pricelist?: string;
    employee_id?: number | null;
    branch_id?: number | null;
    branch_name?: string;
}

/**
 * Creates a real, posted SalesReturn for the InventoryUnit found by
 * identifier -- the original invoice/invoice item/customer are always
 * derived server-side (repository/billing/salesReturnRepository.py::
 * create_no_bill_sales_return), never supplied by this payload.
 */
export const createNoBillSalesReturn = (data: NoBillSalesReturnCreate) =>
    api.post("/sales-return/no-bill", data);
