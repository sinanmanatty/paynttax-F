import type { ChargeBasis, PosChargeType, PosOrder, PosOrderCharge, PosOrderMode } from "../../services/billing/posOrderService";
import { calcPreviewSalesInvoice, type PreviewSalesLine } from "../../utils/marginPreview";
import { currencyDecimals } from "../../utils/money";
import { calcSalesInvoiceTotals, round4, type SalesTaxLineResult } from "../../utils/taxCalculation";

// What a bill is charged on top of its food, worked out on screen the way the server does it when it makes the bill
// (services/billing/chargeRules.py and posChargeInvoiceLines.py), so the guest pays what the till said.

/** The food and drinks of a bill without tax: what a percentage counts on. */
export type Goods = Record<ChargeBasis, number>;

const goodsOf = (rows: SalesTaxLineResult[]): Goods => ({
  before_discount: round4(rows.reduce((sum, row) => sum + row.amount, 0)),
  after_discount: round4(rows.reduce((sum, row) => sum + row.net, 0)),
});

/** Exact, and half a unit of the currency goes up: 10% of 100.05 is 10.01. */
export function percentOf(base: number, percent: number, decimals = currencyDecimals()): number {
  const exact = BigInt(Math.round(base * 1e4)) * BigInt(Math.round(percent * 1e3)) * 10n ** BigInt(decimals);
  return Number((exact + 500_000_000n) / 1_000_000_000n) / 10 ** decimals;
}

/** On the bill that is on screen: not taken off, and not on an earlier bill of the same order. */
const isDue = (charge: Pick<PosOrderCharge, "status" | "billed">) => charge.status === "active" && !charge.billed;

const byItself = (type: PosChargeType): PosOrderCharge => ({
  id: -type.id, charge_type_id: type.id, kind: type.kind, name: type.name, description: null,
  amount: type.default_amount, calculation: type.calculation, percent: type.percent, basis: type.basis,
  tax_id: type.tax_id, tax_exempt: type.tax_exempt, tax_rate: type.tax_rate, tax_inclusive: Boolean(type.tax_inclusive),
  accounting_treatment: type.accounting_treatment, revenue_ledger_id: type.revenue_ledger_id, source: "auto", status: "active",
});

/** The charges of the order on screen, a percentage worked out from the food that is billed now. Before anything is sent
 *  there is no order: then `expected` ones are what the server will add to it by itself. Those have a negative id. */
export function chargesOnScreen(
  order: PosOrder | null, expected: { types: PosChargeType[]; mode: PosOrderMode } | null, goods: Goods,
): PosOrderCharge[] {
  const charges = order?.charges ?? expected?.types.filter((t) => t.auto_modes?.includes(expected.mode)).map(byItself) ?? [];
  return charges.map((charge) => (charge.calculation === "percent" && isDue(charge)
    ? { ...charge, amount: String(percentOf(goods[charge.basis], Number(charge.percent))) } : charge));
}

/** The bill as the server will make it: the bill's discount on the food alone, the charges on top, rounded once at the end. */
export function previewBill(lines: PreviewSalesLine[], discount: number, chargesFor: (goods: Goods) => PosOrderCharge[]) {
  const food = calcPreviewSalesInvoice(lines, "exclusive", discount);
  const charges = chargesFor(goodsOf(food.rows));
  const extra = charges.filter(isDue).flatMap((charge) => calcPreviewSalesInvoice(
    [{ qty: 1, rate: charge.amount, tax_pct: charge.tax_exempt ? 0 : charge.tax_rate }], charge.tax_inclusive ? "inclusive" : "exclusive").rows);
  return { food: food.totals, charges, totals: calcSalesInvoiceTotals([...food.rows, ...extra], discount) };
}

const rule = (c: PosOrderCharge) => [
  c.charge_type_id, c.calculation === "percent" ? `${Number(c.percent)}% ${c.basis}` : Number(c.amount),
  c.tax_exempt ? "exempt" : `${Number(c.tax_rate)}${c.tax_inclusive ? " inside" : ""}`].join(" ");
const rules = (charges: PosOrderCharge[]) => charges.filter(isDue).map(rule).sort().join("\n");

/** Both lists charge the guest the same. Asked right before billing, when the screen has just learnt the order's own charges. */
export const sameCharges = (shown: PosOrderCharge[], actual: PosOrderCharge[]) => rules(shown) === rules(actual);

/** "10%", "12.5%" */
export const rateText = (percent: string | number | null) => `${Number(percent)}%`;

export const BASIS_TEXT: Record<ChargeBasis, string> = { after_discount: "after discount", before_discount: "before discount" };
