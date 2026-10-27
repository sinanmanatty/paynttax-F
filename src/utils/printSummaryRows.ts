import type { InvoiceTemplateProps } from "../components/print/templates/invoice/invoiceTemplateTypes";

/**
 * Presentation-only rules for the A4 financial summary. They decide whether a
 * ZERO row is worth printing; they never change an amount, and the final
 * Total / Grand Total row is not governed by them.
 */
type Data = Partial<InvoiceTemplateProps>;

const n = (value: unknown) => Number(value ?? 0) || 0;

/** Restaurant bills keep every summary row exactly as before. */
const isRestaurantBill = (d: Data) =>
  Boolean(d.orderTypeLabel || d.tableName || d.tokenNumber);

/** A zero discount says nothing, so the row is dropped. */
export function showDiscountRow(d: Data): boolean {
  return isRestaurantBill(d) || n(d.discount) !== 0;
}

/**
 * The Tax row stays whenever tax can apply: a non-zero tax amount, or any
 * line carrying tax (rate, components or a tax-on-margin amount). Only a
 * document with genuinely no tax anywhere drops the "Tax 0.00" row.
 */
export function showTaxRow(d: Data): boolean {
  if (isRestaurantBill(d) || n(d.taxAmount) !== 0) return true;
  return (d.items ?? []).some(
    (item) =>
      n(item.tax) !== 0 ||
      n(item.taxAmount) !== 0 ||
      (Array.isArray(item.components) && item.components.length > 0),
  );
}
