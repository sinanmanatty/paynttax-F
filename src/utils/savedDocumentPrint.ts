// Saved Sales Order / Purchase Order / Quotation / Delivery Note / Proforma
// Invoice -> invoice-shaped print snapshot for the read-only document history
// reprint (and for printing the server response right after a save). Every
// value comes from the saved record - stored line amounts, stored header
// totals, stored currency and status. Nothing is recalculated.
import type { PrintCompanyProfile } from "./printCompanyProfile";
import { printableDate } from "./savedInvoicePrint";
import { withPartyIdentity } from "./printPartyIdentity";

export type DocumentKind =
  | "sales_order"
  | "purchase_order"
  | "quotation"
  | "delivery_note"
  | "proforma_invoice";

export type SavedDocument = Record<string, any> & {
  id: number;
  status?: string | null;
  items?: any[] | null;
};

type Base = Pick<
  PrintCompanyProfile,
  "companyName" | "companyAddress" | "companyPhone" | "trn" | "currencySymbol" | "country"
>;

type KindConfig = {
  title: string;
  numberLabel: string;
  numberKey: string;
  dateKey: string;
  party: "customer" | "supplier";
};

export const DOCUMENT_CONFIG: Record<DocumentKind, KindConfig> = {
  sales_order: { title: "Sales Order", numberLabel: "Order No", numberKey: "order_no", dateKey: "order_date", party: "customer" },
  purchase_order: { title: "Purchase Order", numberLabel: "Order No", numberKey: "order_no", dateKey: "order_date", party: "supplier" },
  quotation: { title: "Quotation", numberLabel: "Quotation No", numberKey: "quotation_no", dateKey: "quotation_date", party: "customer" },
  delivery_note: { title: "Delivery Note", numberLabel: "Delivery Note No", numberKey: "note_no", dateKey: "note_date", party: "customer" },
  proforma_invoice: { title: "Proforma Invoice", numberLabel: "Proforma No", numberKey: "proforma_no", dateKey: "proforma_date", party: "customer" },
};

const num = (value: unknown) => Number(value ?? 0) || 0;

export const documentNumber = (kind: DocumentKind, doc: SavedDocument) =>
  String(doc[DOCUMENT_CONFIG[kind].numberKey] ?? "");

export const documentDate = (kind: DocumentKind, doc: SavedDocument) =>
  printableDate(doc[DOCUMENT_CONFIG[kind].dateKey]);

export const documentPartyName = (kind: DocumentKind, doc: SavedDocument) =>
  String((DOCUMENT_CONFIG[kind].party === "supplier" ? doc.supplier_name : doc.customer_name) ?? "");

const SOURCE_LABELS: Record<string, string> = {
  sales_order: "Sales Order",
  invoice: "Invoice",
  quotation: "Quotation",
};

function asList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((v) => String(v ?? "").trim()).filter(Boolean);
  const text = String(value ?? "").trim();
  return text ? text.split(",").map((v) => v.trim()).filter(Boolean) : [];
}

/** Original-document reference of a saved document, when it has one. */
export function documentReference(kind: DocumentKind, doc: SavedDocument) {
  if (kind === "sales_order") {
    const no = String(doc.quotation_no ?? "").trim();
    return no ? { referenceLabel: "Quotation", referenceNo: no } : {};
  }
  if (kind === "delivery_note") {
    const nos = asList(doc.source_nos);
    if (!nos.length) return {};
    const label = SOURCE_LABELS[String(doc.source_type ?? "")] ?? "Source";
    return { referenceLabel: label, referenceNo: nos.join(", ") };
  }
  return {};
}

export function buildSavedDocumentPrintSnapshot(kind: DocumentKind, doc: SavedDocument, base: Base) {
  const cfg = DOCUMENT_CONFIG[kind];
  const date = documentDate(kind, doc);
  const dueDate =
    kind === "purchase_order" && doc.delivery_date ? printableDate(doc.delivery_date) : date;

  return {
    ...base,
    // The document's own stored currency wins over the tenant's current one.
    currencySymbol: doc.currency || base.currencySymbol,
    documentTitle: cfg.title,
    numberLabel: cfg.numberLabel,
    invoiceNo: documentNumber(kind, doc),
    invoiceDate: date,
    dueDate,
    ...documentReference(kind, doc),
    documentStatus: doc.status || "",
    partyLabel: cfg.party === "supplier" ? ("Supplier" as const) : ("Customer" as const),
    customerName: documentPartyName(kind, doc),
    customerPhone: doc.phone || "",
    // Customer documents persist the party's tax id (trn_no); purchase orders
    // persist none. Address is never stored on a document.
    customerTaxId: cfg.party === "customer" ? String(doc.trn_no ?? "").trim() : "",
    customerAddress: "",
    paymentMode: doc.payment_method || "",
    salesman: "",
    items: (Array.isArray(doc.items) ? doc.items : []).map((item) => ({
      name: item.product_name || "-",
      description: item.specification || "",
      qty: num(item.qty),
      price: num(item.rate),
      tax: num(item.tax_pct),
      // Saved line value net of the saved line discount (same as report rows).
      total: num(item.amount) - num(item.discount_amt),
    })),
    // Saved header amounts: gross, discount, tax and the saved grand total.
    subtotal: num(doc.sub_total),
    taxAmount: num(doc.tax_amount),
    discount: num(doc.discount_amount),
    total: num(doc.grand_total),
    amountInWords: "",
    terms: kind === "proforma_invoice" ? "Proforma Invoice – Not a tax invoice" : doc.narration || doc.comment || "",
    bankDetails: null,
  };
}

/** Saved-document snapshot plus the party's address / missing tax id from the
 *  tenant-scoped party master (persisted values are never overridden). */
export async function buildSavedDocumentPrintSnapshotWithParty(
  kind: DocumentKind,
  doc: SavedDocument,
  base: Base,
) {
  const snapshot = buildSavedDocumentPrintSnapshot(kind, doc, base);
  return DOCUMENT_CONFIG[kind].party === "supplier"
    ? withPartyIdentity(snapshot, "supplier", doc.supplier_id)
    : withPartyIdentity(snapshot, "customer", doc.customer_id);
}

/**
 * Header extras for printing the *current form* of a document (header Print /
 * Save & Print): the number label, the loaded document's own currency and its
 * original-document reference. Form state uses the same keys as the saved
 * record (currency, quotation_no, source_type, source_nos).
 */
export function formPrintExtras(kind: DocumentKind, formState: Record<string, any>, baseCurrency: string) {
  return {
    currencySymbol: formState.currency || baseCurrency,
    numberLabel: DOCUMENT_CONFIG[kind].numberLabel,
    ...documentReference(kind, formState as SavedDocument),
  };
}
