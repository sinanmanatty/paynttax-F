import type { InvoiceOut } from "../services/billing/invoiceService";
import { createBasePrintSnapshot } from "./printCompanyProfile";
import { printBranchOf } from "./printBranch";
import { PARTY_LOOKUP_TIMEOUT_MS, withPartyIdentity } from "./printPartyIdentity";
import { businessDay } from "./localDate";
import { isGccCountry, taxDocumentOf } from "./gccTaxInvoice";
import { unitPrintLines } from "./unitPrintLines";
import { getEmployees } from "../services/creations/employeeService";
import {
  getPrintablePaymentMode,
  resolvePrintBankDetails,
} from "./printBankDetails";

type PrintableBanks = Parameters<typeof resolvePrintBankDetails>[0];

/** Name of the employee saved on a document (More Info > Employee), looked up
 *  from the tenant-scoped employee list. "" when none, unknown, unreadable or
 *  slow -- never guessed, and printing is never blocked. */
export async function savedEmployeeName(employeeId: unknown): Promise<string> {
  const id = Number(employeeId);
  if (!(id > 0)) return "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const response = await Promise.race([
      getEmployees(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("employee lookup timed out")), PARTY_LOOKUP_TIMEOUT_MS);
      }),
    ]);
    const rows = response?.data?.data ?? response?.data ?? [];
    const match = (Array.isArray(rows) ? rows : []).find((e: { id?: number }) => Number(e.id) === id);
    return String(match?.name ?? match?.employee_name ?? "");
  } catch {
    return "";
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** yyyy-mm-dd of a saved BUSINESS date (invoice, return, voucher, payment date): the day as stored, never shifted
 *  to browser time -- a bill made at 18:31 in India must not print the next day. Not for created_at. */
export function printableDate(value?: string | null): string {
  return businessDay(value).slice(0, 10);
}

/** Local clock time of a saved API timestamp, "" when unknown. */
export function printableTime(value?: string | null): string {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
}

/**
 * Print snapshot for a SAVED sales invoice, shared by every reprint entry
 * point (Transaction Report row print, Invoice History modal). Built from the
 * saved invoice's own items/customer/totals -- same shape the "invoice"
 * print pipeline (PrintModalContext -> PrintRenderer) already consumes.
 */
export async function buildSavedInvoicePrintSnapshotWithoutParty(
  full: InvoiceOut,
  banks: PrintableBanks,
) {
  const paymentMode = getPrintablePaymentMode(full, "CASH");
  const base = await createBasePrintSnapshot({
    documentTitle: "Invoice",
    invoiceNo: full.invoice_no || "",
    invoiceDate: printableDate(full.invoice_date),
    branchId: printBranchOf(full, null),
  });

  return {
    ...base,
    // Historical tax-country resolution (utils/taxLabels.ts::
    // resolvePrintTaxProfile order): this SAVED invoice's own immutable
    // tax_profile_key first (falls back to raw tax_country for legacy rows),
    // then the current company profile country (base.country) as the
    // fallback for drafts/legacy rows that never got one stamped.
    country: full.tax_profile_key || full.tax_country || base.country,
    taxDocument: taxDocumentOf(full, base.country),
    currency: full.currency || base.currencySymbol,
    currencySymbol: full.currency || base.currencySymbol,
    customerName: full.customer_name || "Cash Sale",
    customerPhone: full.phone || "",
    // The customer's GSTIN/TRN as persisted on the invoice itself (not the
    // company's `trn`). The address is not stored on the invoice and is
    // filled from the tenant-scoped customer master below.
    customerTaxId: full.trn_no || "",
    customerAddress: "",
    paymentMode,
    payments:
      full.payments && full.payments.length
        ? full.payments
        : full.payment_method
          ? [{ mode: full.payment_method, amount: full.grand_total }]
          : undefined,
    bankDetails: resolvePrintBankDetails(banks, paymentMode, full.bank_id),
    salesman: "",
    documentStatus: full.status,
    invoiceTime: printableTime(full.created_at),
    narration: full.narration || "",
    items: (full.items || []).map((item) => ({
      name: item.product_name || "Item",
      nameLocal: isGccCountry(full.tax_country || base.country) ? (item as { local_name?: string | null }).local_name || undefined : undefined,
      unitLines: unitPrintLines(item.inventory_units),
      code: item.product_code || "",
      mrp: Number(item.mrp ?? 0),
      description: "",
      qty: Number(item.qty || 0),
      price: Number(item.rate || 0),
      tax: Number(item.tax_pct || 0),
      total: Number(item.total ?? item.amount ?? 0),
      discountAmount: Number(item.discount_amt ?? 0),
      discountPercent: Number(item.discount_pct ?? 0),
      components: item.components || [],
      // Saved taxable_base/tax_amt come back for every line (margin or not)
      // -- forward them always, never re-derive.
      taxableAmount: Number(item.taxable_base ?? 0),
      taxAmount: Number(item.tax_amt ?? 0),
    })),
    subtotal: full.sub_total,
    taxAmount: full.tax_amount,
    discount: full.discount_amount,
    // Persisted header adjustment / round-off (grand = lines - discount + adjustment);
    // templates render it only when non-zero, so historical zero rows print unchanged.
    adjustment: full.adjustment_amount,
    total: full.grand_total,
    amountInWords: "",
    terms: "",
  };
}

/** Saved-invoice snapshot plus the saved employee's name and the customer's
 *  address / missing tax id from the tenant-scoped masters (persisted values
 *  are never replaced). Restaurant bills use the ...WithoutParty form (no
 *  employee or party lookup). */
export async function buildSavedInvoicePrintSnapshot(
  full: InvoiceOut,
  banks: PrintableBanks,
) {
  const [snapshot, salesman] = await Promise.all([
    buildSavedInvoicePrintSnapshotWithoutParty(full, banks),
    savedEmployeeName(full.employee_id),
  ]);
  return withPartyIdentity({ ...snapshot, salesman }, "customer", full.customer_id);
}
