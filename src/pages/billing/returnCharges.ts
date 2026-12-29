import type { SalesReturnItemCreate } from "../../services/billing/salesReturnService";
import { formatMoney } from "../../utils/currency";
import { moneyTolerance, roundMoney } from "../../utils/money";
import { round4 } from "../../utils/taxCalculation";

/** A POS charge on the bill: packaging, a service charge, or a fee the restaurant collected for someone else. */
export interface ReturnCharge {
  source_invoice_item_id: number;
  name: string;
  /** Collected for others (a government fee): giving it back lowers what is owed to them, not sales. */
  liability: boolean;
  tax_pct: number;
  components: { component_name: string; component_amount: number }[];
  /** As billed, tax included, and the tax in it. */
  total: number;
  tax: number;
  /** What is not paid back yet. A charge is one unit on the bill, so the quantity is the share that is left. */
  remaining_qty: number;
  remaining_total: number;
  remaining_tax: number;
  /** A percentage: its rate, and all goods of the bill before tax. */
  percent?: number;
  goods?: number;
  picked: boolean;
  /** What goes back now, tax included. */
  amount: string;
  /** The amount was typed, or saved before: it no longer follows the goods. */
  typed?: boolean;
}

/** A line of GET /sales-return/from-source with its `charge` figures. Nothing is ticked: paying a charge back is a decision. */
export const chargeFromSource = (line: any): ReturnCharge => ({
  source_invoice_item_id: Number(line.source_invoice_item_id),
  name: String(line.product_name || "Charge"),
  liability: line.charge.accounting_treatment === "liability",
  tax_pct: Number(line.tax_pct ?? 0),
  components: (line.components ?? []).map((c: any) => ({
    component_name: String(c.component_name ?? ""), component_amount: Number(c.component_amount ?? 0),
  })),
  total: Number(line.charge.total),
  tax: Number(line.charge.tax),
  remaining_qty: Number(line.remaining_qty ?? 0),
  remaining_total: Number(line.charge.remaining_total),
  remaining_tax: Number(line.charge.remaining_tax),
  percent: line.charge.percent,
  goods: line.charge.goods,
  picked: false,
  amount: "",
});

/** A ticked percentage goes back with the goods it was charged on: its share of what comes back now, before tax, or all that
 *  is left when no goods or all of them do. Until somebody types an amount. */
export const followGoods = (charges: ReturnCharge[], goodsBack: number): ReturnCharge[] => charges.map((charge) => {
  if (!charge.picked || charge.typed || !charge.goods) return charge;
  const part = goodsBack > 0 && goodsBack < charge.goods - moneyTolerance() ? (charge.total * goodsBack) / charge.goods : charge.total;
  return { ...charge, amount: String(roundMoney(Math.min(part, charge.remaining_total))) };
});

/** The charges of a saved return. A draft goes by what is left on the bill now, a posted one shows what it paid back. */
export const chargesOfReturn = (items: any[], ofBill: ReturnCharge[] | null): ReturnCharge[] => {
  const saved = new Map(items.filter((i) => i.charge_treatment).map((i) => [Number(i.source_invoice_item_id), i]));
  if (ofBill) {
    return ofBill.map((charge) => {
      const line = saved.get(charge.source_invoice_item_id);
      return line ? { ...charge, picked: true, typed: true, amount: String(roundMoney(Math.min(Number(line.total), charge.remaining_total))) } : charge;
    });
  }
  return [...saved.values()].map((i) => ({
    source_invoice_item_id: Number(i.source_invoice_item_id), name: String(i.product_name), liability: i.charge_treatment === "liability",
    tax_pct: Number(i.tax_pct ?? 0), components: [], total: Number(i.total), tax: Number(i.tax_amt), remaining_qty: Number(i.qty),
    remaining_total: Number(i.total), remaining_tax: Number(i.tax_amt), picked: true, amount: String(roundMoney(Number(i.total))),
  }));
};

type Share = { qty: number; total: number; tax: number };

/** What of a charge goes back, worked out the way the server does it: the whole rest, or its share to four decimals. */
const shareOf = (charge: ReturnCharge, taxMode: string): Share | null => {
  const wanted = Number(charge.amount);
  if (!charge.picked || !(wanted > 0) || !(charge.remaining_total > 0)) return null;
  if (wanted > charge.remaining_total - moneyTolerance()) {
    return { qty: charge.remaining_qty, total: charge.remaining_total, tax: charge.remaining_tax };
  }
  const qty = wanted / charge.total;
  const tax = round4(charge.tax * qty);
  return { qty, tax, total: taxMode === "inclusive" ? round4(charge.total * qty) : round4((charge.total - charge.tax) * qty) + tax };
};

/** Why the ticked charges cannot be paid back as typed, or "". */
export const chargeProblem = (charges: ReturnCharge[]): string => {
  for (const charge of charges.filter((c) => c.picked)) {
    const wanted = Number(charge.amount);
    if (!(wanted > 0)) return `Enter how much of ${charge.name} goes back`;
    if (wanted > charge.remaining_total + moneyTolerance()) return `Only ${formatMoney(charge.remaining_total)} of ${charge.name} is left to pay back`;
  }
  return "";
};

type Component = { component_name: string; amount: number };

/** The ticked charges as return lines, and what they add to the totals of the goods. */
export function chargesPaidBack(charges: ReturnCharge[], taxMode: string) {
  const rows = charges.flatMap((charge) => {
    const share = shareOf(charge, taxMode);
    return share ? [{ charge, ...share, net: share.total - share.tax }] : [];
  });
  const sum = (pick: (row: (typeof rows)[number]) => number) => round4(rows.reduce((total, row) => total + pick(row), 0));
  const components: Component[] = rows.flatMap(({ charge, tax }) => charge.components.map((c) => ({
    component_name: c.component_name, amount: charge.tax > 0 ? (c.component_amount * tax) / charge.tax : 0,
  })));
  return {
    rows,
    net: sum((row) => row.net),
    tax: sum((row) => row.tax),
    total: sum((row) => row.total),
    components,
    rates: [...new Set(rows.filter((row) => row.tax > 0).map((row) => row.charge.tax_pct))],
    lines: rows.map(({ charge, qty, net }): SalesReturnItemCreate => ({
      product_id: null, product_name: charge.name, qty, unit: "Nos", rate: round4(net), discount_pct: 0, tax_id: null, tax_pct: charge.tax_pct,
      components: [], source_invoice_item_id: charge.source_invoice_item_id,
    })),
  };
}

/** Tax components of the goods with those of the charges added to the row of the same name (CGST, SGST, VAT ...). */
export const addComponents = (goods: Component[], charges: Component[]): Component[] => {
  const all = goods.map((row) => ({ ...row }));
  for (const charge of charges) {
    const row = all.find((r) => r.component_name === charge.component_name);
    if (row) row.amount += charge.amount;
    else all.push({ ...charge });
  }
  return all;
};

/** The one tax rate of goods and charges together, "multiple", or null. */
export const sharedRate = (goods: number | "multiple" | null, rates: number[]): number | "multiple" | null => {
  if (goods === "multiple") return goods;
  const all = new Set(goods == null ? rates : [goods, ...rates]);
  return all.size > 1 ? "multiple" : ([...all][0] ?? null);
};
