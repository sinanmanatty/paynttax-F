// Tax-on-Margin PREVIEW for POS carts (pos.tsx, POSPaymentPage,
// RestaurantCafePOS/CartPanel). Pure lookup + the shared calculator in
// taxCalculation.ts -- no formulas here. The backend
// (services/billing/marginTaxService.py) is authoritative on save; this
// only keeps what the cashier sees equal to what will be saved.
import { findProductById } from "../components/common/ProductSearchInput";
import {
  calcSalesInvoiceLines,
  calcSalesInvoiceTotals,
  calcSalesTaxLine,
  previewMarginCostBasis,
  round4,
  type SalesTaxLineResult,
  type TaxMode,
} from "./taxCalculation";

type MarginProduct = {
  id?: number | string;
  is_tax_on_margin?: boolean | null;
  item_type?: string | null;
  is_non_inventory?: boolean | null;
  purchase_cost?: number | string | null;
};

const registry = new Map<number, MarginProduct>();

/** POS screens call this with the product list they already loaded. */
export function registerMarginProducts(products: MarginProduct[] | null | undefined) {
  (products || []).forEach((p) => {
    const id = Number(p?.id);
    if (id) {
      registry.set(id, {
        is_tax_on_margin: p.is_tax_on_margin,
        item_type: p.item_type,
        is_non_inventory: p.is_non_inventory,
        purchase_cost: p.purchase_cost,
      });
    }
  });
}

export type PreviewSalesLine = {
  product_id?: number | string | null;
  id?: number | string | null;
  qty?: number | string | null;
  rate?: number | string | null;
  price?: number | string | null;
  discount_pct?: number | string | null;
  tax_pct?: number | string | null;
  batch_cost?: number | string | null;
  // A line may carry the product fields itself (pos.tsx spreads the product
  // into each cart line).
  is_tax_on_margin?: boolean | null;
  item_type?: string | null;
  is_non_inventory?: boolean | null;
  purchase_cost?: number | string | null;
};

function productFor(line: PreviewSalesLine): MarginProduct | undefined {
  const id = Number(line.product_id ?? line.id);
  if (!id) return undefined;
  const known = registry.get(id) ?? (findProductById(id) as MarginProduct | undefined);
  if (known) return known;
  if (line.is_tax_on_margin === undefined) return undefined;
  return {
    is_tax_on_margin: line.is_tax_on_margin,
    item_type: line.item_type,
    is_non_inventory: line.is_non_inventory,
    purchase_cost: line.purchase_cost,
  };
}

/** Per-unit preview acquisition cost for a cart line, or null (normal). */
export function previewLineCostBasis(line: PreviewSalesLine): number | null {
  return previewMarginCostBasis(productFor(line), line.batch_cost);
}

export function calcPreviewSalesLine(
  line: PreviewSalesLine,
  taxMode: TaxMode = "exclusive",
): SalesTaxLineResult {
  const costBasis = previewLineCostBasis(line);
  const qty = Number(line.qty || 0) || 0;
  return calcSalesTaxLine(
    {
      qty: line.qty,
      rate: line.rate ?? line.price,
      discount_pct: line.discount_pct,
      tax_pct: line.tax_pct,
    },
    taxMode,
    costBasis !== null ? round4(costBasis * qty) : null,
  );
}

/** Whole-cart Sales Invoice preview: margin cost per line + the shared
 *  header-discount allocation (taxCalculation.calcSalesInvoiceLines), so a
 *  POS cart with an invoice discount previews exactly what will be saved. */
export function calcPreviewSalesInvoice(
  lines: PreviewSalesLine[],
  taxMode: TaxMode = "exclusive",
  discountAmount = 0,
  adjustmentAmount = 0,
) {
  const rows = calcSalesInvoiceLines(
    lines.map((line) => {
      const costBasis = previewLineCostBasis(line);
      const qty = Number(line.qty || 0) || 0;
      return {
        item: {
          qty: line.qty,
          rate: line.rate ?? line.price,
          discount_pct: line.discount_pct,
          tax_pct: line.tax_pct,
        },
        marginCostTotal: costBasis !== null ? round4(costBasis * qty) : null,
      };
    }),
    taxMode,
    discountAmount,
  );
  return { rows, totals: calcSalesInvoiceTotals(rows, discountAmount, adjustmentAmount) };
}
