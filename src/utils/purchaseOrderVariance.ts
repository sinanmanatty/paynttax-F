import { roundNearest } from "./money";
// ACC-06H2B: Purchase Order vs Purchase Invoice variance (informational only -- never blocks a conversion).
//
// The invoice is always calculated from its own inputs under the current policy (header trade discount allocated
// before VAT). A Purchase Order saved before ACC-06H2B (tax_calc_version null) was calculated on the legacy rule, so
// converting it can legitimately produce a different VAT / payable. This pure helper turns the PO's saved reference
// figures and the live invoice figures into one comparison the screen shows BEFORE the invoice is saved, so a
// difference is never silently ignored. It performs no calculation of its own beyond the difference.

export interface PurchaseOrderReference {
  orderNo: string | null;
  total: number;
  taxAmount: number;
  taxCalcVersion: number | null;
}

export interface PurchaseOrderVariance {
  orderNo: string | null;
  legacyOrder: boolean;
  orderTotal: number;
  invoiceTotal: number;
  totalDifference: number;   // invoice - order
  orderTax: number;
  invoiceTax: number;
  taxDifference: number;     // invoice - order
  totalMatches: boolean;
  taxMatches: boolean;
}

const money2 = (value: number): number => {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return roundNearest(Math.abs(n) + Number.EPSILON) * (n < 0 ? -1 : 1);
};

/** Reads the prefill-from-PO response (purchase_order_total / _tax_amount / _tax_calc_version). null when the
 *  response carries no reference total (older server), so no misleading notice is built. */
export function purchaseOrderReferenceFromPrefill(prefill: any): PurchaseOrderReference | null {
  if (!prefill || prefill.purchase_order_total === undefined || prefill.purchase_order_total === null) return null;
  const version = prefill.purchase_order_tax_calc_version;
  return {
    orderNo: prefill.purchase_order_no ?? prefill.source_no ?? null,
    total: Number(prefill.purchase_order_total) || 0,
    taxAmount: Number(prefill.purchase_order_tax_amount) || 0,
    taxCalcVersion: version === undefined || version === null ? null : Number(version),
  };
}

export function buildPurchaseOrderVariance(
  reference: PurchaseOrderReference,
  invoiceTotal: number,
  invoiceTax: number,
): PurchaseOrderVariance {
  const orderTotal = money2(reference.total);
  const orderTax = money2(reference.taxAmount);
  const invTotal = money2(invoiceTotal);
  const invTax = money2(invoiceTax);
  const totalDifference = money2(invTotal - orderTotal);
  const taxDifference = money2(invTax - orderTax);
  return {
    orderNo: reference.orderNo,
    legacyOrder: reference.taxCalcVersion == null,
    orderTotal,
    invoiceTotal: invTotal,
    totalDifference,
    orderTax,
    invoiceTax: invTax,
    taxDifference,
    totalMatches: totalDifference === 0,
    taxMatches: taxDifference === 0,
  };
}
