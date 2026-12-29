import { afterEach, describe, expect, it } from "vitest";
import type { PosChargeType, PosOrder, PosOrderCharge } from "../../services/billing/posOrderService";
import { forceCurrencyForTests } from "../../utils/currency";
import { chargesOnScreen, percentOf, previewBill, sameCharges } from "./orderCharges";

const charge = (over: Partial<PosOrderCharge> = {}): PosOrderCharge => ({
  id: 1, charge_type_id: 1, kind: "other", name: "Service Charge", description: null, amount: "0.00", calculation: "percent", percent: "10",
  basis: "after_discount", tax_id: 5, tax_exempt: false, tax_rate: "5.000", tax_inclusive: false, accounting_treatment: "income",
  revenue_ledger_id: 9, source: "manual", status: "active", billed: false, ...over,
});
const type = (over: Partial<PosChargeType> = {}): PosChargeType => ({
  id: 7, code: "SVC", name: "Service Charge", kind: "other", default_amount: "0.00", calculation: "percent", percent: "10", basis: "after_discount",
  tax_id: 5, tax_exempt: false, accounting_treatment: "income", revenue_ledger_id: 9, ledger_name: null, auto_apply_modes: ["dine_in"], auto_apply: true,
  branch_ids: [], suggest_modes: ["dine_in"], auto_modes: ["dine_in"], is_active: true, configured: true, tax_label: "VAT 5%", tax_rate: "5.0",
  tax_inclusive: false, ...over,
});
const fee = { id: 2, charge_type_id: 2, name: "Municipality Fee", percent: "7", basis: "before_discount", tax_exempt: true, tax_id: null, tax_rate: null } as const;
const order = (...charges: PosOrderCharge[]) => ({ id: 3, charges }) as PosOrder;
const dish = (rate: number, qty = 1) => ({ product_id: null, qty, rate, discount_pct: 0, tax_pct: 5 });
const bill = (lines: ReturnType<typeof dish>[], discount: number, ...charges: PosOrderCharge[]) =>
  previewBill(lines, discount, (goods) => chargesOnScreen(order(...charges), null, goods));

afterEach(() => forceCurrencyForTests(null));

// The figures are those of the server's own tests (tests/pg_concurrency/test_charge_percent_auto_pg.py).
describe("a percentage on the till", () => {
  it("is of the food alone, without tax, before or after the discount of the bill", () => {
    const { charges, food, totals } = bill([dish(100, 2)], 20, charge(), charge(fee));
    expect(charges.map((c) => c.amount)).toEqual(["18", "14"]);
    expect([food.sub_total, totals.tax_amount, totals.grand_total]).toEqual([200, 9.9, 221.9]);
  });

  it.each([["INR", 100.05, "10", 10.01], ["INR", 33.33, "12.5", 4.17], ["KWD", 1.235, "10", 0.124], ["KWD", 4.755, "0.125", 0.006], ["JPY", 1050, "7", 74]])(
    "%s: %d at %s%% is %d, half a unit goes up", (currency, price, percent, amount) => {
      forceCurrencyForTests(currency);
      expect(Number(bill([dish(price)], 0, charge({ percent })).charges[0].amount)).toBe(amount);
    });

  it("does not round up what is only just below half a cent", () => {
    expect(percentOf(71.4994, 7, 2)).toBe(5);                                          // 5.004958
    expect(percentOf(71.5, 7, 2)).toBe(5.01);
  });

  it("is rounded once with the food, as on the bill", () => {
    expect(bill([dish(33.35)], 0, charge()).totals.grand_total).toBe(38.52);           // 35.0175 + 3.5070; apart it was 38.53
  });

  it("with a tax inside a charge the guest pays the amount and no more", () => {
    const { totals } = bill([dish(100)], 0, charge({ calculation: "fixed", percent: null, amount: "10.03", tax_inclusive: true }));
    expect([totals.grand_total, totals.tax_amount]).toEqual([115.03, 5.4776]);
  });

  it("leaves out what was taken off or is on an earlier bill, and keeps the amount that was billed", () => {
    const { charges, totals } = bill([dish(100)], 0, charge({ status: "voided" }), charge({ id: 2, status: "billed", billed: true, amount: "25.00" }),
      charge({ id: 3, calculation: "fixed", percent: null, amount: "6.00", billed: true }));
    expect([totals.grand_total, charges[1].amount]).toEqual([105, "25.00"]);
  });
});

describe("before anything is sent", () => {
  const goods = { before_discount: 200, after_discount: 180 };
  const types = [type(), type({ id: 8, name: "Bag", calculation: "fixed", percent: null, default_amount: "2.00", auto_modes: ["takeaway"], tax_inclusive: true }),
    type({ id: 9, name: "Candle", auto_modes: [] })];

  it("shows what the server will add to an order of this kind", () => {
    const shown = (mode: "dine_in" | "takeaway") => chargesOnScreen(null, { types, mode }, goods).map((c) => [c.id, c.name, c.amount, c.source]);
    expect(shown("dine_in")).toEqual([[-7, "Service Charge", "18", "auto"]]);
    expect(shown("takeaway")).toEqual([[-8, "Bag", "2.00", "auto"]]);
  });

  it("goes by the order as soon as there is one, and shows nothing for tickets without an order", () => {
    expect(chargesOnScreen(order(), { types, mode: "dine_in" }, goods)).toEqual([]);
    expect(chargesOnScreen(null, null, goods)).toEqual([]);
  });

  it("copes with a server that does not know automatic charges yet", () => {
    expect(chargesOnScreen(null, { types: [type({ auto_modes: undefined })], mode: "dine_in" }, goods)).toEqual([]);
  });
});

describe("sameCharges", () => {
  const expected = chargesOnScreen(null, { types: [type()], mode: "dine_in" }, { before_discount: 0, after_discount: 0 });
  it("compares what the guest is charged, not the rows or the running amount", () => {
    expect(sameCharges(expected, [charge({ id: 40, charge_type_id: 7, amount: "18.00" })])).toBe(true);
    expect(sameCharges(expected, [charge({ charge_type_id: 7 }), charge({ id: 2, charge_type_id: 8, status: "voided" })])).toBe(true);
  });
  it.each([{ percent: "12.5" }, { basis: "before_discount" as const }, { tax_rate: "18" }, { tax_exempt: true }, { tax_inclusive: true }, { status: "voided" as const }, { charge_type_id: 8 }])(
    "sees a different %o", (over) => {
      expect(sameCharges(expected, [charge({ charge_type_id: 7, ...over })])).toBe(false);
    });
  it("sees a changed amount and a second charge", () => {
    const fixed = charge({ calculation: "fixed", percent: null, amount: "6.00" });
    expect(sameCharges([fixed], [{ ...fixed, amount: "6.000" }])).toBe(true);
    expect(sameCharges([fixed], [{ ...fixed, amount: "6.50" }])).toBe(false);
    expect(sameCharges([fixed], [fixed, { ...fixed, id: 2 }])).toBe(false);
  });
});
