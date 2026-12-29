import { roundMoney } from "./money";
export type TaxMode = "exclusive" | "inclusive";

export type TaxLineInput = {
  qty?: number | string | null;
  rate?: number | string | null;
  discount_pct?: number | string | null;
  tax_pct?: number | string | null;
};

export type TaxLineResult = {
  amount: number;
  discount_amt: number;
  net: number;
  tax_amt: number;
  total: number;
};

export type TaxTotalsResult = {
  sub_total: number;
  tax_amount: number;
  discount_amount: number;
  adjustment_amount: number;
  grand_total: number;
};

/** Half-up on the decimal value, as the server does: 5% of 1.235 is 0.0618, though the computer holds 0.061749999... */
export const round4 = (value: number) =>
  Math.round(Number((value * 10000).toPrecision(15))) / 10000;

/** Currency precision (INR): 2dp, ROUND_HALF_UP on the value's 4dp form --
 *  mirrors backend money2() (Decimal half-up), e.g. 119.175 -> 119.18
 *  (a plain toFixed(2) gives 119.17 because 119.175 is 119.17499... in
 *  binary). The Sales Invoice / Sales Return payable is stored at this
 *  precision and payments must equal it exactly. */
export const round2 = (value: number) => {
  const units = Math.round((Number(value) || 0) * 10000);
  const sign = units < 0 ? -1 : 1;
  return (sign * Math.floor((Math.abs(units) + 50) / 100)) / 100;
};

const toNumber = (value: number | string | null | undefined) =>
  Number(value || 0) || 0;

export function calcTaxLine(
  item: TaxLineInput,
  taxMode: TaxMode = "exclusive",
): TaxLineResult {
  const qty = toNumber(item.qty);
  const rate = toNumber(item.rate);
  const discountPct = toNumber(item.discount_pct);
  const taxPct = toNumber(item.tax_pct);

  const amount = round4(qty * rate);
  const discount_amt = round4((amount * discountPct) / 100);
  const discountedAmount = round4(amount - discount_amt);

  if (taxMode === "inclusive" && taxPct) {
    const net = round4(discountedAmount / (1 + taxPct / 100));
    const tax_amt = round4(discountedAmount - net);
    return { amount, discount_amt, net, tax_amt, total: discountedAmount };
  }

  const net = discountedAmount;
  const tax_amt = round4((net * taxPct) / 100);
  return { amount, discount_amt, net, tax_amt, total: round4(net + tax_amt) };
}

export function calcTaxTotals(
  rows: TaxLineResult[],
  discountAmount = 0,
  adjustmentAmount = 0,
): TaxTotalsResult {
  const sub_total = round4(rows.reduce((sum, row) => sum + row.net, 0));
  const tax_amount = round4(rows.reduce((sum, row) => sum + row.tax_amt, 0));
  const lineTotal = round4(rows.reduce((sum, row) => sum + row.total, 0));
  const discount_amount = round4(discountAmount);
  const adjustment_amount = round4(adjustmentAmount);
  const grand_total = round4(lineTotal - discount_amount + adjustment_amount);

  return {
    sub_total,
    tax_amount,
    discount_amount,
    adjustment_amount,
    grand_total,
  };
}

// ─── Tax-on-Margin (sales-side PREVIEW mirror) ─────────────────────────────
// Mirrors backend repository/billing/taxCalculation.py::calc_margin_tax_amounts
// / calc_sales_tax_item exactly. The backend remains authoritative: it
// re-resolves the acquisition cost (serial unit > batch > product) and
// recomputes on save; these helpers only make previews match it. Never
// used by purchase-side screens. calcTaxLine above is unchanged.
//
// Exclusive: taxable_base = max(net - C, 0); tax = base * t; total = net + tax
// Inclusive: m = max(G - C, 0); base = m / (1 + t); tax = m - base;
//            net = G - tax; total = G
// C = total acquisition cost for the line's qty. Negative margin => 0 tax.

export type SalesTaxLineResult = TaxLineResult & {
  taxable_base: number;
  is_tax_on_margin: boolean;
};

export function calcMarginTaxAmounts(
  consideration: number,
  totalCost: number,
  taxPct: number,
  taxMode: TaxMode = "exclusive",
): { taxable_base: number; tax_amt: number; net: number; total: number } {
  const g = round4(consideration);
  const c = round4(totalCost);
  const pct = toNumber(taxPct);
  const margin = Math.max(round4(g - c), 0);
  if (taxMode === "inclusive") {
    if (pct) {
      const base = round4(margin / (1 + pct / 100));
      const tax = round4(margin - base);
      return { taxable_base: base, tax_amt: tax, net: round4(g - tax), total: g };
    }
    return { taxable_base: margin, tax_amt: 0, net: g, total: g };
  }
  const base = margin;
  const tax = round4((base * pct) / 100);
  return { taxable_base: base, tax_amt: tax, net: g, total: round4(g + tax) };
}

/** Sales-side line. `headerDiscount` = this line's share of the Sales
 *  Invoice's invoice-level discount (allocateHeaderDiscount below), taken
 *  off the line consideration BEFORE tax -- mirrors backend
 *  calc_sales_tax_item(header_discount=...). 0 => unchanged behaviour. */
export function calcSalesTaxLine(
  item: TaxLineInput,
  taxMode: TaxMode = "exclusive",
  marginCostTotal?: number | null,
  headerDiscount = 0,
): SalesTaxLineResult {
  const h = round4(toNumber(headerDiscount));
  const normal = calcTaxLine(item, taxMode);
  const isMargin = marginCostTotal !== null && marginCostTotal !== undefined;
  if (!isMargin && !h) {
    return { ...normal, taxable_base: normal.net, is_tax_on_margin: false };
  }
  const consideration = round4(normal.amount - normal.discount_amt - h);
  const taxPct = toNumber(item.tax_pct);
  if (isMargin) {
    const m = calcMarginTaxAmounts(consideration, marginCostTotal as number, taxPct, taxMode);
    return {
      amount: normal.amount,
      discount_amt: normal.discount_amt,
      net: m.net,
      tax_amt: m.tax_amt,
      total: m.total,
      taxable_base: m.taxable_base,
      is_tax_on_margin: true,
    };
  }
  const g = Math.max(consideration, 0);
  if (taxMode === "inclusive" && taxPct) {
    const net = round4(g / (1 + taxPct / 100));
    const tax_amt = round4(g - net);
    return { amount: normal.amount, discount_amt: normal.discount_amt, net, tax_amt, total: g,
      taxable_base: net, is_tax_on_margin: false };
  }
  const tax_amt = round4((g * taxPct) / 100);
  return { amount: normal.amount, discount_amt: normal.discount_amt, net: g, tax_amt,
    total: round4(g + tax_amt), taxable_base: g, is_tax_on_margin: false };
}

// ─── Sales Invoice header discount (PREVIEW mirror) ────────────────────────
// Mirrors backend repository/billing/taxCalculation.py::
// allocate_header_discount / calc_sales_invoice_totals -- the single rule:
// the invoice-level discount is allocated to every line with a positive
// value (qty*rate - line discount; zero-rated lines included) in
// proportion to that value, BEFORE tax; round4 shares, the last eligible
// line takes the remainder so the shares add up to the discount exactly.
// Totals then keep grand = sub_total - discount + tax + adjustment, with
// sub_total = sum(net) + discount and grand = sum(total) + adjustment.

/** Value a line contributes before the header discount. */
export function headerDiscountBase(item: TaxLineInput): number {
  const amount = round4(toNumber(item.qty) * toNumber(item.rate));
  return round4(amount - round4((amount * toNumber(item.discount_pct)) / 100));
}

const toUnits = (v: number) => BigInt(Math.round(toNumber(v) * 10000));
const fromUnits = (v: bigint) => Number(v) / 10000;

/** Proportional allocation, exact in 0.0001 units (ROUND_HALF_UP like the
 *  backend's Decimal maths). A discount above the invoice value is capped
 *  at it for the preview; the backend rejects it on save. */
export function allocateHeaderDiscount(bases: number[], discount: number): number[] {
  const b = bases.map(toUnits);
  const shares: bigint[] = b.map(() => 0n);
  let d = toUnits(discount);
  const eligible = b.map((v, i) => (v > 0n ? i : -1)).filter((i) => i >= 0);
  if (d <= 0n || eligible.length === 0) return shares.map(fromUnits);
  const total = eligible.reduce((sum, i) => sum + b[i], 0n);
  if (d > total) d = total;
  let allocated = 0n;
  eligible.slice(0, -1).forEach((i) => {
    shares[i] = (2n * d * b[i] + total) / (2n * total);
    allocated += shares[i];
  });
  const last = eligible[eligible.length - 1];
  shares[last] = d - allocated;
  let excess = shares[last] - b[last];
  if (excess > 0n) {
    shares[last] = b[last];
    for (const i of eligible.slice(0, -1).reverse()) {
      const take = b[i] - shares[i] < excess ? b[i] - shares[i] : excess;
      shares[i] += take;
      excess -= take;
      if (excess === 0n) break;
    }
  }
  return shares.map(fromUnits);
}

export type SalesInvoiceLineInput = {
  item: TaxLineInput;
  /** TOTAL acquisition cost for a Tax-on-Margin line, else null. */
  marginCostTotal?: number | null;
};

export type SalesInvoiceLineResult = SalesTaxLineResult & { header_discount_amt: number };

export function calcSalesInvoiceLines(
  lines: SalesInvoiceLineInput[],
  taxMode: TaxMode,
  discount: number,
): SalesInvoiceLineResult[] {
  const shares = allocateHeaderDiscount(lines.map((l) => headerDiscountBase(l.item)), discount);
  return lines.map((l, i) => ({
    ...calcSalesTaxLine(l.item, taxMode, l.marginCostTotal ?? null, shares[i]),
    header_discount_amt: shares[i],
  }));
}

export function calcSalesInvoiceTotals(
  rows: SalesTaxLineResult[],
  discountAmount = 0,
  adjustmentAmount = 0,
): TaxTotalsResult & { taxable_amount: number } {
  const net = rows.reduce((sum, r) => sum + r.net, 0);
  const lineTotal = rows.reduce((sum, r) => sum + r.total, 0);
  const discount_amount = round4(discountAmount);
  const adjustment_amount = round4(adjustmentAmount);
  return {
    sub_total: round4(net + discount_amount),
    tax_amount: round4(rows.reduce((sum, r) => sum + r.tax_amt, 0)),
    discount_amount,
    adjustment_amount,
    // Canonical payable at the company currency's decimals (backend round_money).
    grand_total: roundMoney(lineTotal + adjustment_amount),
    taxable_amount: round4(rows.reduce((sum, r) => sum + r.taxable_base, 0)),
  };
}

type MarginProductLike = {
  is_tax_on_margin?: boolean | null;
  item_type?: string | null;
  is_non_inventory?: boolean | null;
  purchase_cost?: number | string | null;
};

/** Same eligibility rule as backend marginTaxService.is_margin_eligible:
 *  flag ON and a stock (goods) item -- never Service / Non-Inventory. */
export function isMarginEligibleProduct(product: MarginProductLike | null | undefined): boolean {
  if (!product || !product.is_tax_on_margin) return false;
  if (String(product.item_type || "product").toLowerCase() === "service") return false;
  return !product.is_non_inventory;
}

/** Preview per-unit acquisition cost: batch cost > product cost, else null
 *  (the backend will then reject the line -- it never taxes on a 0 cost).
 *  Serial unit costs are only known server-side; the preview uses the
 *  product/batch cost for them and the saved invoice is authoritative. */
export function previewMarginCostBasis(
  product: MarginProductLike | null | undefined,
  batchCost?: number | string | null,
): number | null {
  if (!isMarginEligibleProduct(product)) return null;
  const b = toNumber(batchCost);
  if (b > 0) return b;
  const p = toNumber(product?.purchase_cost);
  return p > 0 ? p : null;
}
