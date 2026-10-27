import type { InvoiceTemplateProps } from "../components/print/templates/invoice/invoiceTemplateTypes";
import { formatMoney } from "../components/print/templates/invoice/invoiceTemplateTypes";
import { dueDateRow } from "./printDocumentFields";
import { printTaxNumberLabel } from "./taxLabels";

/**
 * Optional business-document fields a dot-matrix template can add (E2).
 *
 * Every value comes straight from the existing print snapshot; nothing is
 * recalculated. A missing value renders as "" (never a placeholder), so a
 * field the document does not have simply prints nothing. These ids are
 * additive: the ids already used by saved templates are resolved by
 * DotMatrixPrintPreview exactly as before.
 */
export type DotMatrixDocumentField = {
  id: string;
  label: string;
  /** Designer px, same unit as every saved field width. */
  width: number;
  align: "left" | "center" | "right";
};

export const DOT_MATRIX_DOCUMENT_FIELDS: DotMatrixDocumentField[] = [
  { id: "document-title", label: "DOCUMENT TITLE", width: 180, align: "left" },
  { id: "reference-no", label: "REFERENCE NO", width: 110, align: "left" },
  { id: "customer-address", label: "PARTY ADDRESS", width: 220, align: "left" },
  { id: "customer-phone", label: "PARTY PHONE", width: 120, align: "left" },
  { id: "customer-tax-id", label: "PARTY GSTIN / TRN", width: 190, align: "left" },
  { id: "due-date", label: "DUE DATE", width: 90, align: "center" },
  { id: "payment-mode", label: "PAYMENT MODE", width: 100, align: "left" },
  { id: "tax-amount", label: "TAX AMOUNT", width: 110, align: "right" },
  { id: "adjustment", label: "ADJUSTMENT", width: 110, align: "right" },
  { id: "terms", label: "TERMS", width: 260, align: "left" },
  { id: "document-narration", label: "DOCUMENT NARRATION", width: 260, align: "left" },
];

const DOCUMENT_FIELD_IDS = new Set(DOT_MATRIX_DOCUMENT_FIELDS.map((f) => f.id));

export const isDotMatrixDocumentField = (id: string) => DOCUMENT_FIELD_IDS.has(id);

/** Accounting vouchers and credit / debit notes carry ledger lines, not
 *  taxed invoice items: they have no authoritative tax amount or party
 *  address / tax id, so those fields stay blank for them. */
function isLedgerDocument(data: Partial<InvoiceTemplateProps>): boolean {
  const d = data as { isVoucher?: boolean; isLedgerDocument?: boolean };
  return Boolean(d.isVoucher || d.isLedgerDocument);
}

const text = (value: unknown) => String(value ?? "").trim();

/**
 * Value for a new E2 field id, or `undefined` when `id` is not one of them
 * (so the caller keeps its existing behaviour for every older id).
 */
export function resolveDocumentField(
  id: string,
  data: Partial<InvoiceTemplateProps>,
  currency?: string,
): string | undefined {
  if (!isDotMatrixDocumentField(id)) return undefined;
  const ledger = isLedgerDocument(data);

  switch (id) {
    case "document-title":
      return text(data.documentTitle);
    case "reference-no":
      return text(data.referenceNo);
    case "customer-address":
      return text(data.customerAddress);
    case "customer-phone":
      return text(data.customerPhone);
    case "customer-tax-id": {
      // The PARTY's own number (customerTaxId) - never the company `trn`.
      const taxId = text(data.customerTaxId);
      return taxId ? `${printTaxNumberLabel(data.country)}: ${taxId}` : "";
    }
    case "due-date":
      return dueDateRow(data)?.value ?? "";
    case "payment-mode":
      return text(data.paymentMode);
    case "tax-amount":
      if (ledger || data.taxAmount === undefined || data.taxAmount === null) return "";
      return formatMoney(data.taxAmount, currency);
    case "adjustment": {
      // Persisted signed round-off; shown only when non-zero, like the A4
      // templates.
      const adjustment = Number(data.adjustment ?? 0);
      return adjustment ? formatMoney(adjustment, currency) : "";
    }
    case "terms":
      return text(data.terms);
    case "document-narration":
      return text(data.narration);
    default:
      return undefined;
  }
}
