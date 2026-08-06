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

export const round4 = (value: number) =>
  Math.round((value + Number.EPSILON) * 10000) / 10000;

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
