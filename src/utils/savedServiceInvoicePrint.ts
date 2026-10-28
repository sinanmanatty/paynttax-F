import type { ServiceInvoiceOut } from "../services/billing/serviceInvoiceService";
import { createBasePrintSnapshot } from "./printCompanyProfile";
import { withPartyIdentity } from "./printPartyIdentity";
import { getPrintablePaymentMode, resolvePrintBankDetails } from "./printBankDetails";
import { printableDate } from "./savedInvoicePrint";

type PrintableBanks = Parameters<typeof resolvePrintBankDetails>[0];

/**
 * Print snapshot for a SAVED Service Invoice (Save & Print, header Print,
 * Service Report print). Every value is the server's persisted one -- stored
 * line tax/total, stored header totals, stored currency and tax snapshot.
 * Nothing is recalculated here.
 */
export async function buildSavedServiceInvoicePrintSnapshotWithoutParty(
  full: ServiceInvoiceOut,
  banks: PrintableBanks,
) {
  const paymentMode = getPrintablePaymentMode(
    full as unknown as Parameters<typeof getPrintablePaymentMode>[0],
    "CREDIT",
  );
  const base = await createBasePrintSnapshot({
    documentTitle: "Service Invoice",
    invoiceNo: full.invoice_no || "",
    invoiceDate: printableDate(full.invoice_date),
    dueDate: printableDate(full.invoice_date),
  });

  return {
    ...base,
    country: full.tax_profile_key || full.tax_country || base.country,
    currency: full.currency || base.currencySymbol,
    currencySymbol: full.currency || base.currencySymbol,
    customerName: full.customer_name || "",
    customerPhone: full.phone || "",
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
    narration: full.narration || "",
    items: (full.items || []).map((item) => ({
      name: item.product_name || "Service",
      // Scope of Service is the line's printed description.
      description: item.scope_of_service || "",
      qty: Number(item.qty || 0),
      price: Number(item.rate || 0),
      tax: Number(item.tax_pct || 0),
      total: Number(item.total ?? item.amount ?? 0),
      components: item.components || [],
      taxableAmount: Number(item.taxable_base ?? 0),
      taxAmount: Number(item.tax_amt ?? 0),
      discountAmount: Number(item.discount_amt || 0),
      discountPercent: Number(item.discount_pct || 0),
    })),
    subtotal: full.sub_total,
    taxAmount: full.tax_amount,
    discount: full.discount_amount,
    total: full.grand_total,
    amountInWords: "",
    terms: "",
  };
}

export async function buildSavedServiceInvoicePrintSnapshot(
  full: ServiceInvoiceOut,
  banks: PrintableBanks,
) {
  return withPartyIdentity(
    await buildSavedServiceInvoicePrintSnapshotWithoutParty(full, banks),
    "customer",
    full.customer_id,
  );
}
