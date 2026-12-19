import type { InvoiceOut } from "../../../services/billing/invoiceService";

export type BrowseStep =
  | { kind: "load"; id: number }
  | { kind: "exit" }
  | { kind: "none"; message?: string };

/** Previous: from a fresh draft start at the newest invoice, else step to the older one. */
export function previousInvoiceStep(
  posInvoices: InvoiceOut[],
  browsingInvoiceId: number | null,
): BrowseStep {
  if (posInvoices.length === 0) {
    return { kind: "none", message: "No invoices found for today" };
  }
  if (browsingInvoiceId == null) {
    return { kind: "load", id: posInvoices[posInvoices.length - 1].id };
  }
  const idx = posInvoices.findIndex((inv) => inv.id === browsingInvoiceId);
  if (idx <= 0) {
    return { kind: "none", message: "No older invoices today" };
  }
  return { kind: "load", id: posInvoices[idx - 1].id };
}

/** Next: past the newest invoice (or unknown id) goes back to the fresh draft. */
export function nextInvoiceStep(
  posInvoices: InvoiceOut[],
  browsingInvoiceId: number | null,
): BrowseStep {
  if (browsingInvoiceId == null) return { kind: "none" };
  const idx = posInvoices.findIndex((inv) => inv.id === browsingInvoiceId);
  if (idx === -1 || idx >= posInvoices.length - 1) return { kind: "exit" };
  return { kind: "load", id: posInvoices[idx + 1].id };
}

/** Exact invoice number first (today's, then recent), then partial match in the same order. */
export function findInvoiceByQuery(
  query: string,
  posInvoices: InvoiceOut[],
  allRecentInvoices: InvoiceOut[],
): InvoiceOut | undefined {
  const q = query.trim().toLowerCase();
  if (!q) return undefined;
  const no = (inv: InvoiceOut) => (inv.invoice_no || "").toLowerCase();
  return (
    posInvoices.find((inv) => no(inv) === q) ||
    allRecentInvoices.find((inv) => no(inv) === q) ||
    posInvoices.find((inv) => no(inv).includes(q)) ||
    allRecentInvoices.find((inv) => no(inv).includes(q))
  );
}

// Maps a saved InvoiceOut's items into the cart-item shape POSSidebar /
// CartItemCard / the grandTotal calc expect (price+rate both set,
// line_key unique per row). batch_id is intentionally left undefined —
// InvoiceItemOut doesn't carry it, and Pay/Hold are disabled in browse
// mode anyway (see POSSidebar isBrowsing), so no stock/batch resolution
// is ever attempted off this data.
export const mapInvoiceToCart = (full: InvoiceOut) =>
  (full.items || []).map((item) => ({
    id: item.product_id,
    product_id: item.product_id,
    name: item.product_name,
    product_name: item.product_name,
    unit: item.unit || "Nos",
    qty: Number(item.qty || 0),
    price: Number(item.rate || 0),
    rate: Number(item.rate || 0),
    discount_pct: Number(item.discount_pct || 0),
    tax_pct: Number(item.tax_pct || 0),
    line_key: `${item.product_id ?? "x"}::none::${item.id}`,
  }));
