import type { PurchaseOrderVariance } from "../../utils/purchaseOrderVariance";
import { getTaxProfile } from "../../utils/taxLabels";
import { formatMoney } from "../../utils/currency";

// ACC-06H2B: shown on the Purchase Invoice screen while a Purchase Order is being converted. Informational only:
// it never disables Save -- the invoice is the statutory document and is always calculated from its own inputs.
// Payable (grand total) and VAT/GST are compared separately: a tax-inclusive legacy PO keeps the same payable while its
// tax changes, so a payable-only comparison would hide a real difference.
const fmt = (n: number) => formatMoney(n);
const signed = (n: number) => `${n > 0 ? "+" : ""}${fmt(n)}`;

export function describeVariance(variance: PurchaseOrderVariance, taxLabel = "VAT"): string {
  const { totalMatches, taxMatches, legacyOrder } = variance;
  if (totalMatches && taxMatches) return `Invoice totals and ${taxLabel} match the Purchase Order.`;
  if (legacyOrder) {
    const cause = `This Purchase Order was saved before the trade discount was applied before ${taxLabel}; `
      + `the invoice takes ${taxLabel} on the discounted value.`;
    if (totalMatches) return `${cause} The payable is unchanged, but the ${taxLabel} amount differs.`;
    if (taxMatches) return `${cause} The payable differs; the ${taxLabel} amount is the same.`;
    return `${cause} Both the payable and the ${taxLabel} amount differ.`;
  }
  return "The invoice figures differ from the Purchase Order because its quantities, rates, discount, "
    + "tax or adjustment were changed after loading.";
}

export default function PurchaseOrderVarianceNotice({
  variance,
  country,
}: {
  variance: PurchaseOrderVariance;
  country?: string | null;
}) {
  const taxLabel = country ? getTaxProfile(country).taxLabel : "VAT";
  const differs = !variance.totalMatches || !variance.taxMatches;
  const tone = differs
    ? "border-amber-300 bg-amber-50 text-amber-900"
    : "border-green-300 bg-green-50 text-green-900";
  const diffClass = (matches: boolean) => (matches ? "" : "font-semibold");

  return (
    <div
      data-testid="po-variance-notice"
      data-differs={differs ? "true" : "false"}
      role="status"
      className={`rounded-lg border px-3 py-2 text-xs ${tone}`}
    >
      <div className="font-medium">
        Purchase Order {variance.orderNo || ""} vs this invoice (information only)
      </div>
      <div className="mt-1 grid grid-cols-4 gap-x-4">
        <span />
        <span className="text-gray-600">Order</span>
        <span className="text-gray-600">Invoice</span>
        <span className="text-gray-600">Difference</span>
        <span>Total payable</span>
        <span data-testid="po-variance-order-total">{fmt(variance.orderTotal)}</span>
        <span data-testid="po-variance-invoice-total">{fmt(variance.invoiceTotal)}</span>
        <span
          data-testid="po-variance-total-diff"
          data-differs={variance.totalMatches ? "false" : "true"}
          className={diffClass(variance.totalMatches)}
        >
          {signed(variance.totalDifference)}
        </span>
        <span>{taxLabel} amount</span>
        <span data-testid="po-variance-order-tax">{fmt(variance.orderTax)}</span>
        <span data-testid="po-variance-invoice-tax">{fmt(variance.invoiceTax)}</span>
        <span
          data-testid="po-variance-tax-diff"
          data-differs={variance.taxMatches ? "false" : "true"}
          className={diffClass(variance.taxMatches)}
        >
          {signed(variance.taxDifference)}
        </span>
      </div>
      <div className="mt-1" data-testid="po-variance-message">{describeVariance(variance, taxLabel)}</div>
    </div>
  );
}
