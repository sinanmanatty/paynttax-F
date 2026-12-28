import { NEUTRAL_FALLBACK_CURRENCY } from "../../../../utils/currencyFromCountry";
import { currencyCode, numberLocale } from "../../../../utils/currency";
import { currencyDecimals, moneyDigits } from "../../../../utils/money";

export type InvoiceItemTaxComponent = {
  component_name: string;
  component_rate: number;
  component_amount: number;
};

export type InvoiceItem = {
  name: string;
  /** Second-language dish name (item master local_name), printed under the name on GCC receipts. */
  nameLocal?: string;
  description: string;
  qty: number;
  price: number;
  /** Saved product code and MRP per billed unit (supermarket bill). */
  code?: string;
  mrp?: number;
  tax: number;
  total: number;
  /** Saved line discount, when authoritative invoice data supplies it. */
  discountAmount?: number;
  discountPercent?: number;
  /** Per-component breakdown (e.g. CGST 9% + SGST 9%) when the line's Tax
   *  has Tax Components. When present, templates should show these
   *  instead of a single flat "tax%" figure. Empty/omitted otherwise. */
  components?: InvoiceItemTaxComponent[];
  /** Tax-on-Margin line only: the frozen margin taxable base and its tax.
   *  When present, templates must show THESE as the line's taxable value /
   *  tax instead of deriving taxable = qty x price (which would imply a
   *  false effective rate). Omitted for normal lines. */
  taxableAmount?: number;
  taxAmount?: number;
  /** Restaurant bill: line is an additional charge (packaging/delivery/other),
   *  i.e. a persisted product-less invoice line. */
  isCharge?: boolean;
  /** Restaurant bill: combo this line belongs to (persisted bundle_name). */
  comboName?: string;
};

export type InvoiceTemplateProps = {
  companyName: string;
  companyLocalName?: string;
  companyAddress: string;
  companyPhone: string;
  trn: string;
  /** Per-tenant currency symbol/code (e.g. "AED", "SAR", "$") from the
   *  company profile (already country/tenant-resolved server-side).
   *  formatMoney() falls back to a neutral default when absent -- see
   *  NEUTRAL_FALLBACK_CURRENCY in utils/currencyFromCountry.ts. */
  currencySymbol?: string;
  /** Tenant/company country, from the same backend profile fetch as
   *  currencySymbol/trn above (see utils/printCompanyProfile.ts). This is
   *  the primary source for print tax terminology (utils/taxLabels.ts's
   *  getTaxProfile()) -- resolved once per print snapshot rather than
   *  read fresh from localStorage inside the template, so terminology
   *  stays consistent with the rest of this snapshot's company data. */
  country?: string | null;
  /** Set for a saved sales invoice: what a VAT receipt needs besides the figures (utils/gccTaxInvoice.ts). `country`
   *  above may hold only a tax profile key ("generic"), so the country itself is here. */
  taxDocument?: { country: string | null; issuedAt: string | null; status: string | null };
  customerName: string;
  customerAddress: string;
  customerPhone: string;
  /** The PARTY's own GSTIN/TRN (customer on sales documents, supplier on
   *  purchase documents). Distinct from `trn`, which is always the printing
   *  company's own tax number. Rendered only when non-empty. */
  customerTaxId?: string;
  /** Label for the party slot on party-labelled layouts (thermal receipt).
   *  Purchase documents put the supplier in the customerName slot; omit for
   *  sales documents (renders "Customer"). */
  partyLabel?: "Customer" | "Supplier";
  invoiceNo: string;
  invoiceDate: string;
  dueDate: string;
  /** Heading of the document-details box (set per print type by
   *  PrintRenderer; defaults to "Invoice Details"). */
  detailsTitle?: string;
  /** Thermal footer content for this document type (see
   *  utils/printDocumentFields.ts). Undefined keeps the configured footer. */
  footerMode?: "configured" | "terms" | "none";
  /** Label for `dueDate` ("Due Date" / "Expected Delivery"), or null when no
   *  such date applies to the document. Undefined keeps the legacy row. */
  dueDateLabel?: string | null;
  /** Label for the document number (default "Invoice No"). Return / note
   *  documents pass e.g. "Return No" so their own number is not presented
   *  as an invoice number. */
  numberLabel?: string;
  /** Original document this one refers to (a return's source invoice /
   *  purchase). Shown only when referenceNo is set. */
  referenceLabel?: string;
  referenceNo?: string;
  referenceDate?: string;
  /** Saved document status. "CANCELLED" makes PrintRenderer stamp a
   *  cancelled banner on any template / print mode. */
  documentStatus?: string;
  paymentMode: string;
  payments?: Array<{ mode: string; amount: number; bank_id?: number | null }>;
  narration?: string;
  /** Restaurant bill header rows -- all optional, rendered only when set. */
  orderTypeLabel?: string;
  tableName?: string;
  tokenNumber?: string;
  coverCount?: number;
  deliveryAddress?: string;
  platformName?: string;
  platformOrderId?: string;
  driverName?: string;
  isCod?: boolean;
  bankDetails?: {
    bankName?: string;
    accountName?: string;
    accountNumber?: string;
    iban?: string;
    swift?: string;
    branch?: string;
  } | null;
  salesman: string;
  /** Bill time, POS terminal and logged-in cashier, when known. */
  invoiceTime?: string;
  counterName?: string;
  cashierName?: string;
  items: InvoiceItem[];
  subtotal: number;
  taxAmount: number;
  discount: number;
  /** Persisted header adjustment / round-off, added to the total
   *  (grand = lines - discount + adjustment). Signed; rendered only when
   *  non-zero, so documents without one print exactly as before. */
  adjustment?: number;
  total: number;
  /** Final-amount label for the document (e.g. "Credit Amount"). Optional;
   *  templates fall back to their neutral default. */
  totalLabel?: string;
  /** Purchase Invoice: the final row reads "Grand Total" when a financial
   *  breakdown exists and "Total" otherwise. Set from the print type. */
  grandTotalLabel?: boolean;
  amountInWords: string;
  terms: string;
  /** Optional override for the document title shown in the template header.
   *  Defaults to the template's built-in title (e.g. "TAX INVOICE").
   *  Pass "Proforma Invoice" when printing a proforma. */
  documentTitle?: string;
  /** Snapshot is a ledger-line document (voucher / credit or debit note),
   *  not a taxed item invoice. Dot-matrix fields that only make sense for
   *  item invoices (tax amount) stay blank for these. */
  isLedgerDocument?: boolean;
  isVoucher?: boolean;
  /** Built-in thermal layout: this document must print every row it has
   *  (item descriptions, discount, payment splits, tax) whatever the
   *  tenant's thermal display toggles, so the printed totals reconcile.
   *  Set only by the saved Service Invoice snapshot; absent everywhere else,
   *  so other receipts print exactly as before. */
  thermalShowAll?: boolean;
  /** Extra label/value rows under the document details (built-in thermal),
   *  e.g. customer GSTIN, salesman, credit period, due date. */
  extraDetailRows?: Array<{ label: string; value: string }>;
  /** Persisted tax split totals (e.g. CGST 9% / SGST 9%) printed under the
   *  tax row (built-in thermal). Only given when they add up to taxAmount. */
  taxBreakdown?: Array<{ label: string; amount: number }>;
  /** Dot matrix without a saved template for this document: print the
   *  fixed-width text invoice (utils/serviceInvoiceDotMatrixText.ts) instead
   *  of the generic stationery positions. Set only by the saved Service
   *  Invoice snapshot. */
  dotMatrixTextLayout?: boolean;
};

export const formatMoney = (
  amount: number | null | undefined,
  // Not "AED" -- a missing currency here must never silently look like a
  // UAE tenant. Callers should always be passing the resolved tenant
  // currency (see InvoiceTemplateProps.currencySymbol above); this is a
  // last-resort neutral default.
  currency: string = NEUTRAL_FALLBACK_CURRENCY,
) =>
  `${currency} ${(amount ?? 0).toLocaleString(numberLocale(currency), moneyDigits(currencyDecimals(currency || currencyCode())))}`;

/**
 * Tax Component invoice display rule: instead of a single "GST 18%" figure,
 * show each component separately, e.g. "CGST 9%" / "SGST 9%" on their own
 * lines. Falls back to the flat tax % when the line's Tax has no
 * components (VAT / flat Sales Tax) — unchanged from before this feature.
 */
export const formatTaxCellLines = (item: InvoiceItem): string[] => {
  if (item.components && item.components.length > 0) {
    return item.components.map((c) => `${c.component_name} ${c.component_rate}%`);
  }
  return [`${item.tax ?? 0}%`];
};
