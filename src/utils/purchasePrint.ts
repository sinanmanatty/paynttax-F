// Single Purchase Invoice print-snapshot builder, fed from a PERSISTED
// purchase (the create/update API response, or a history row). Save & Print
// and history reprint both use it, so the same saved purchase always prints
// the same financial summary. Nothing is recalculated: every amount is the
// saved value.
import { createBasePrintSnapshot } from "./printCompanyProfile";
import { printBranchOf } from "./printBranch";
import { getPrintablePaymentMode } from "./printBankDetails";
import { withPartyIdentity } from "./printPartyIdentity";
import { printableDate } from "./savedInvoicePrint";
import type { PurchaseOut } from "../services/inventory/purchaseService";

function localDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// yyyy-mm-dd in local time of a real UTC instant (created_at) -- never the raw ISO/UTC timestamp from the API.
export function purchasePrintDate(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return localDate(date);
}

export async function buildSavedPurchasePrintSnapshot(
  purchase: PurchaseOut,
  options: { resolveParty?: boolean } = {},
) {
  const invoiceDate = purchase.purchase_date
    ? printableDate(purchase.purchase_date)
    : purchasePrintDate(purchase.created_at);
  const base = await createBasePrintSnapshot({
    documentTitle: "Purchase Invoice",
    invoiceNo: purchase.purchase_no,
    invoiceDate,
    dueDate: invoiceDate,
    branchId: printBranchOf(purchase, null),
  });

  const snapshot = {
    ...base,
    // Party slot is the supplier here, not a customer (template prop names
    // stay customerName/customerAddress for sales and purchase documents).
    customerName: purchase.supplier_name || "",
    customerPhone: purchase.phone || "",
    // The SUPPLIER's tax id (never the purchasing company's `trn`, which
    // stays the company's own). Purchases persist no supplier tax id/address,
    // so both are filled from the tenant-scoped supplier master below.
    customerAddress: "",
    customerTaxId: "",
    partyLabel: "Supplier" as const,
    paymentMode: getPrintablePaymentMode(
      { payment_method: purchase.payment_method },
      "CREDIT",
    ),
    salesman: "",
    items: purchase.items.map((item) => ({
      name: item.product_name,
      // Same source as the create flow (PurchasePage: specification);
      // product code is only a last-resort fallback.
      description: item.specification || item.product_code || "",
      qty: item.qty,
      price: item.rate,
      tax: item.tax_pct,
      // Saved line total (after line discount and tax), the same value the
      // Sales Invoice print uses -- PurchaseItem.amount is only qty x rate.
      total: Number(item.total ?? item.amount ?? 0),
    })),
    subtotal: purchase.sub_total,
    taxAmount: purchase.tax_amount,
    discount: purchase.discount_amount,
    adjustment: purchase.adjustment_amount,
    total: purchase.grand_total,
    amountInWords: "",
    terms: purchase.narration || "",
  };

  return options.resolveParty === false
    ? snapshot
    : withPartyIdentity(snapshot, "supplier", purchase.supplier_id);
}

/** The create/update purchase API wraps the saved purchase as
 *  `{ success, data: <purchase> }`. Returns that persisted purchase when the
 *  response really carries one, otherwise null (callers then fall back). */
export function unwrapSavedPurchase(response: unknown): PurchaseOut | null {
  const saved = (response as { data?: { data?: unknown } } | null | undefined)?.data?.data;
  if (
    saved &&
    typeof saved === "object" &&
    typeof (saved as { purchase_no?: unknown }).purchase_no === "string" &&
    (saved as { purchase_no: string }).purchase_no &&
    Array.isArray((saved as { items?: unknown }).items)
  ) {
    return saved as PurchaseOut;
  }
  return null;
}
