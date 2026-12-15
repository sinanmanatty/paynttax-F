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
