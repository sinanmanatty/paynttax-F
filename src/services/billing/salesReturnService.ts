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
}

export interface SalesReturnCreate {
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
    currency?: string;
    tax_mode?: string;
    refund_method?: "CASH" | "BANK" | "CREDIT_NOTE" | "MULTIPLE";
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
