// Presentation helpers for the built-in thermal receipt. They only decide
// WHICH saved values to show and how to group them. Money totals are never
// recalculated: when the saved values do not agree with each other, the
// receipt falls back to the plainer line instead of printing its own figure.
import type { InvoiceTemplateProps } from "../invoice/invoiceTemplateTypes";
import { currencyDecimals, roundNearest } from "../../../../utils/money";

type Data = Partial<InvoiceTemplateProps>;
type Item = InvoiceTemplateProps["items"][number];

const round2 = (n: number) => roundNearest(n + Number.EPSILON);
const near = (a: number, b: number, tolerance: number) => Math.abs(a - b) <= tolerance + 1e-9;
/** Allowance in smallest units of the currency (0.011 for a 2-decimal one). */
const units = (count: number) => count / 10 ** currencyDecimals();
const sum = (values: number[]) => values.reduce((total, n) => total + n, 0);

export type LineAmounts = {
  /** Value printed in the Amount column for each item. */
  amounts: number[];
  /** Label of the saved subtotal row. */
  subtotalLabel: "SUB TOTAL" | "TAXABLE VALUE";
  /** True when the column shows qty x rate, so line discounts still have to
   *  be taken off to reach the subtotal. */
  gross: boolean;
};

/** Amount column = qty x rate, but only when those values (less any saved
 *  line discount) add up to the saved subtotal. Otherwise (tax-inclusive
 *  prices, offers without a saved discount) the saved line total is printed. */
export function receiptLineAmounts(data: Data): LineAmounts {
  const items = data.items || [];
  const gross = items.map((i) => Number(i.qty) * Number(i.price));
  const net = sum(items.map((i, n) => gross[n] - Number(i.discountAmount ?? 0)));
  const subtotal = Number(data.subtotal ?? 0);
  if (items.length > 0 && gross.every(Number.isFinite) && near(net, subtotal, units(1.1))) {
    return { amounts: gross.map(round2), subtotalLabel: "SUB TOTAL", gross: true };
  }
  const amounts = items.map((i) => Number(i.total ?? 0));
  const lines = sum(amounts);
  // Lines that carry their tax: the saved subtotal is the value before tax.
  const taxInclusive =
    Number(data.taxAmount) > 0 &&
    !near(lines, subtotal, units(1.1)) &&
    near(lines, Number(data.total ?? 0) + Number(data.discount ?? 0) - Number(data.adjustment ?? 0), units(2.1));
  return { amounts, subtotalLabel: taxInclusive ? "TAXABLE VALUE" : "SUB TOTAL", gross: false };
}

export type TaxPart = { name: string; amount: number };

/** Saved tax components (CGST + SGST, IGST, ...) summed over the document.
 *  Empty unless every taxed line has components that add up to its tax and
 *  the rounded parts are within one paisa of the rounded saved tax amount
 *  (rounding each half separately can move their sum by 0.01 -- the same
 *  allowance as the saved Service Invoice print). */
export function receiptTaxParts(data: Data): TaxPart[] {
  const taxed = (data.items || []).filter((i) => Number(i.taxAmount) > 0);
  if (taxed.length === 0) return [];
  const totals = new Map<string, number>();
  for (const item of taxed) {
    const parts = item.components || [];
    const partSum = sum(parts.map((c) => Number(c.component_amount)));
    if (parts.length === 0 || !near(partSum, Number(item.taxAmount), units(1.1))) return [];
    for (const c of parts) {
      totals.set(c.component_name, (totals.get(c.component_name) ?? 0) + Number(c.component_amount));
    }
  }
  const result = [...totals].map(([name, amount]) => ({ name, amount: round2(amount) }));
  return near(sum(result.map((p) => p.amount)), round2(Number(data.taxAmount)), units(1)) ? result : [];
}

export type TaxSummary = {
  /** Tax column headings: component names, or the single tax name. */
  columns: string[];
  rows: Array<{ rate: number; taxable: number; taxes: number[] }>;
  taxable: number;
  taxes: number[];
};

/** Rate-wise tax table from the saved line values, or null when they are
 *  missing or do not reconcile with the document (unsaved cart, tax on
 *  margin, a document type that does not carry taxable values). */
export function receiptTaxSummary(data: Data, taxName: string): TaxSummary | null {
  const items: Item[] = data.items || [];
  if (!(Number(data.taxAmount) > 0) || items.length === 0) return null;
  if (!items.every((i) => Number.isFinite(i.taxableAmount) && Number.isFinite(i.taxAmount))) return null;

  const taxableTotal = sum(items.map((i) => Number(i.taxableAmount)));
  const taxTotal = sum(items.map((i) => Number(i.taxAmount)));
  if (!near(taxTotal, Number(data.taxAmount), units(0.5))) return null;
  if (!near(taxableTotal + taxTotal, Number(data.total ?? 0) - Number(data.adjustment ?? 0), units(2.1))) return null;

  // At most two component columns fit the paper (CGST + SGST).
  const parts = receiptTaxParts(data);
  const split = parts.length > 0 && parts.length <= 2;
  const columns = split ? parts.map((p) => p.name) : [taxName];

  const byRate = new Map<number, { taxable: number; taxes: number[] }>();
  for (const item of items) {
    const rate = Number(item.tax || 0);
    const row = byRate.get(rate) ?? { taxable: 0, taxes: columns.map(() => 0) };
    row.taxable += Number(item.taxableAmount);
    columns.forEach((name, n) => {
      row.taxes[n] += split
        ? sum((item.components || []).filter((c) => c.component_name === name).map((c) => Number(c.component_amount)))
        : Number(item.taxAmount);
    });
    byRate.set(rate, row);
  }

  return {
    columns,
    rows: [...byRate]
      .sort((a, b) => a[0] - b[0])
      .map(([rate, row]) => ({ rate, taxable: round2(row.taxable), taxes: row.taxes.map(round2) })),
    taxable: round2(taxableTotal),
    taxes: split ? parts.map((p) => p.amount) : [round2(taxTotal)],
  };
}

/** Saving against MRP, from saved values only. 0 when no line carries an MRP
 *  or nothing was saved. */
export function receiptYouSaved(data: Data): number {
  const items: Item[] = data.items || [];
  const priced = items.filter((i) => Number(i.mrp) > 0);
  if (priced.length === 0) return 0;
  const atMrp = sum(priced.map((i) => Number(i.mrp) * Number(i.qty)));
  // Every line has an MRP: compare with what the customer paid, so a bill
  // discount counts too. Otherwise only the lines that have one.
  const paid = priced.length === items.length
    ? Number(data.total ?? 0) - Number(data.adjustment ?? 0)
    : sum(priced.map((i) => Number(i.total ?? 0)));
  return Math.max(0, round2(atMrp - paid));
}
