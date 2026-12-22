import { describe, expect, it } from "vitest";
import {
  buildBilledKotItems,
  buildLegacyInvoiceItems,
  buildLegacyInvoicePayload,
  buildLegacyKotItems,
  buildV2SettlePayload,
  checkSettlePreconditions,
} from "./restaurantSettle";

const base = {
  kitchenMode: "screen" as "screen" | "printer" | "none",
  cart: [] as any[],
  itemStatusById: {} as Record<number, string | undefined>,
  splitMode: false,
  splitAmounts: { CASH: "", BANK: "", CREDIT: "" } as any,
  paymentMode: "CASH" as const,
  customerId: null as number | null,
  bankId: null as number | null,
  cartPayable: 100,
};

describe("checkSettlePreconditions", () => {
  it("passes a plain cash bill with an open shift", () => {
    expect(checkSettlePreconditions(base)).toEqual({ ok: true, hasCashLeg: true, splitPayments: [] });
  });

  const unfinished = {
    cart: [{ kot_item_id: 1 }, { kot_item_id: 2 }, { kot_item_id: null }] as any,
    itemStatusById: { 1: "completed", 2: "cooking" } as Record<number, string | undefined>,
  };

  it("with a kitchen screen, asks before billing lines the kitchen has not marked ready", () => {
    const r = checkSettlePreconditions({ ...base, ...unfinished });
    expect(r).toEqual({
      ok: false,
      needsConfirm: true,
      message: "1 item(s) not marked ready by the kitchen",
    });
  });

  it("bills anyway once the cashier confirmed", () => {
    const r = checkSettlePreconditions({ ...base, ...unfinished, ignoreNotReady: true });
    expect(r).toEqual({ ok: true, hasCashLeg: true, splitPayments: [] });
  });

  it("never waits on the kitchen without a kitchen screen", () => {
    for (const kitchenMode of ["printer", "none"] as const) {
      const r = checkSettlePreconditions({ ...base, ...unfinished, kitchenMode });
      expect(r).toEqual({ ok: true, hasCashLeg: true, splitPayments: [] });
    }
  });

  it("takes cash with no shift open (the restaurant POS has no cash-drawer shift)", () => {
    expect(checkSettlePreconditions({ ...base })).toEqual({ ok: true, hasCashLeg: true, splitPayments: [] });
  });

  it("does not need a shift for a bank-only bill", () => {
    const r = checkSettlePreconditions({ ...base, paymentMode: "BANK" as any, bankId: 3 });
    expect(r).toEqual({ ok: true, hasCashLeg: false, splitPayments: [] });
  });

  it("asks whether the rider brought the cash before a COD order is saved as cash", () => {
    expect(checkSettlePreconditions({ ...base, codCashPending: true })).toEqual({
      ok: false, needsConfirm: true, confirm: "cod", message: "Has the rider brought the cash?",
    });
    const split = { splitMode: true, splitAmounts: { CASH: "40", BANK: "60", CREDIT: "" } as any, bankId: 3 };
    expect(checkSettlePreconditions({ ...base, ...split, codCashPending: true })).toMatchObject({ confirm: "cod" });
  });

  it("does not ask when no cash is recorded, and asks about the kitchen first", () => {
    expect(checkSettlePreconditions({ ...base, codCashPending: true, paymentMode: "BANK" as any, bankId: 3 }).ok).toBe(true);
    const r = checkSettlePreconditions({ ...base, ...unfinished, codCashPending: true });
    expect(r).toEqual({ ok: false, needsConfirm: true, message: "1 item(s) not marked ready by the kitchen" });
  });

  it("needs a customer for credit", () => {
    const r = checkSettlePreconditions({ ...base, paymentMode: "CREDIT" as any });
    expect(r).toEqual({ ok: false, message: "Select a customer (New Order) before billing on Due/Credit" });
  });

  it("builds split payments, dropping zero parts, bank id only on BANK", () => {
    const r = checkSettlePreconditions({
      ...base,
      splitMode: true,
      splitAmounts: { CASH: "60", BANK: "40", CREDIT: "" },
      bankId: 7,
    });
    expect(r).toEqual({
      ok: true,
      hasCashLeg: true,
      splitPayments: [
        { mode: "CASH", amount: 60, bank_id: null },
        { mode: "BANK", amount: 40, bank_id: 7 },
      ],
    });
  });

  it("split with no cash part needs no shift", () => {
    const r = checkSettlePreconditions({
      ...base, splitMode: true, bankId: 7,
      splitAmounts: { CASH: "0", BANK: "100", CREDIT: "" },
    });
    expect(r.ok).toBe(true);
    expect((r as any).hasCashLeg).toBe(false);
  });

  it("split BANK part needs a bank", () => {
    const r = checkSettlePreconditions({ ...base, splitMode: true, splitAmounts: { CASH: "60", BANK: "40", CREDIT: "" } });
    expect(r).toEqual({ ok: false, message: "Select a bank before billing part of the amount by Bank" });
  });

  it("split CREDIT part needs a customer", () => {
    const r = checkSettlePreconditions({ ...base, splitMode: true, splitAmounts: { CASH: "60", BANK: "", CREDIT: "40" } });
    expect(r).toEqual({ ok: false, message: "Select a customer (New Order) before billing part on Due/Credit" });
  });

  it("split must equal the payable total", () => {
    const r = checkSettlePreconditions({ ...base, splitMode: true, splitAmounts: { CASH: "50", BANK: "", CREDIT: "" } });
    expect(r.ok).toBe(false);
    expect((r as any).message).toMatch(/^Split payments \(.*50.*\) must equal total \(.*100.*\)$/);
  });

  it("split by Payment Mode makes one BANK part per bank, each through its own bank", () => {
    const r = checkSettlePreconditions({
      ...base, splitMode: true, cartPayable: 100,
      splitAmounts: { CASH: "40", BANK: "60", CREDIT: "" },
      splitBankLegs: [{ payModeId: 1, bank_id: 2, amount: 35 }, { payModeId: 2, bank_id: 1, amount: 25 }],
    });
    expect(r).toEqual({
      ok: true, hasCashLeg: true,
      splitPayments: [
        { mode: "CASH", amount: 40, bank_id: null },
        { mode: "BANK", amount: 35, bank_id: 2 },
        { mode: "BANK", amount: 25, bank_id: 1 },
      ],
    });
  });

  it("split with every part empty fails the total check", () => {
    const r = checkSettlePreconditions({ ...base, splitMode: true });
    expect(r.ok).toBe(false);
  });
});

describe("buildBilledKotItems", () => {
  const lines = [
    { kot_item_id: 1, qty: 2 },
    { kot_item_id: 2, qty: 3 },
  ];

  it("bills full qty when nothing typed", () => {
    expect(buildBilledKotItems(lines, {})).toEqual({
      ok: true, items: [{ id: 1, billed_qty: 2 }, { id: 2, billed_qty: 3 }],
    });
  });

  it("uses typed qty and drops zero lines", () => {
    expect(buildBilledKotItems(lines, { 1: "0", 2: "1" })).toEqual({ ok: true, items: [{ id: 2, billed_qty: 1 }] });
  });

  it("rejects over, negative and non-numeric qty", () => {
    for (const v of ["4", "-1", "abc"]) {
      expect(buildBilledKotItems(lines, { 2: v })).toEqual({
        ok: false, message: "Bill quantity must be between zero and the remaining KOT quantity",
      });
    }
  });

  it("rejects when all qty are zero", () => {
    expect(buildBilledKotItems(lines, { 1: "0", 2: "0" })).toEqual({
      ok: false, message: "Select at least one KOT quantity to bill",
    });
  });
});

describe("payload builders", () => {
  const orderMeta: any = {
    customerId: 5, customerName: "Ann", customerPhone: "99", waiterId: 8, discountAmount: 10, activeKotIds: [11, 12],
  };
  const common = {
    orderMeta, paymentMode: "BANK" as const, bankId: 4, shiftId: 9,
    splitMode: false, splitPayments: [], orderMetaJson: { token_number: "T-1" } as any, activeKotIds: [11, 12],
  };

  it("V2 settle payload", () => {
    expect(buildV2SettlePayload({ ...common, expectedVersion: 3, kotItems: [{ id: 1, billed_qty: 2 }] })).toEqual({
      expected_version: 3,
      customer_id: 5, customer_name: "Ann", phone: "99", employee_id: 8, discount_amount: 10,
      auto_round_off: true, payment_method: "BANK", bank_id: 4, shift_id: 9,
      order_meta_json: { token_number: "T-1" },
      source_ids: [11, 12],
      kot_items: [{ id: 1, billed_qty: 2 }],
    });
  });

  it("bills as the default employee when no waiter is picked, and the waiter wins when one is", () => {
    const noWaiter = { ...orderMeta, waiterId: null } as any;
    const args = { ...common, expectedVersion: 1, kotItems: [] };
    expect(buildV2SettlePayload({ ...args, orderMeta: noWaiter, defaultEmployeeId: 3 }).employee_id).toBe(3);
    expect(buildV2SettlePayload({ ...args, orderMeta: noWaiter }).employee_id).toBeUndefined();
    expect(buildV2SettlePayload({ ...args, defaultEmployeeId: 3 }).employee_id).toBe(8);
  });

  it("V2 payload omits empty fields, bank on non-bank, source_ids without KOTs", () => {
    const p = buildV2SettlePayload({
      ...common, orderMeta: { activeKotIds: [], discountAmount: 0, customerPhone: "" } as any,
      paymentMode: "CASH", activeKotIds: [], shiftId: null, expectedVersion: 1, kotItems: [],
    });
    expect(p.bank_id).toBeUndefined();
    expect(p.shift_id).toBeUndefined();
    expect(p.discount_amount).toBeUndefined();
    expect(p.phone).toBeUndefined();
    expect(p).not.toHaveProperty("source_ids");
    expect(p).not.toHaveProperty("payments");
  });

  it("includes payments only for a non-empty split", () => {
    const sp = [{ mode: "CASH" as const, amount: 5, bank_id: null }];
    expect(buildV2SettlePayload({ ...common, splitMode: true, splitPayments: sp, expectedVersion: 1, kotItems: [] }).payments).toEqual(sp);
    expect(buildV2SettlePayload({ ...common, splitMode: true, splitPayments: [], expectedVersion: 1, kotItems: [] })).not.toHaveProperty("payments");
    expect(buildV2SettlePayload({ ...common, splitMode: false, splitPayments: sp, expectedVersion: 1, kotItems: [] })).not.toHaveProperty("payments");
  });

  it("legacy items copy only the invoice fields", () => {
    const line: any = {
      product_id: 1, product_name: "Tea", product_code: "T", qty: 2, unit: "Nos", rate: 10,
      kot_item_id: 4, sales_unit_id: 2, package_content_qty: 1, discount_pct: 0, tax_pct: 5, sentToKot: true, extra: "x",
    };
    expect(buildLegacyInvoiceItems([line])).toEqual([{
      product_id: 1, product_name: "Tea", product_code: "T", qty: 2, unit: "Nos", rate: 10,
      kot_item_id: 4, sales_unit_id: 2, package_content_qty: 1, discount_pct: 0, tax_pct: 5,
    }]);
  });

  it("legacy items never send an empty-string package_content_qty", () => {
    const line: any = { product_id: 1, product_name: "Tea", qty: 1, unit: "Base unit", rate: 10, kot_item_id: 4, sales_unit_id: 1, package_content_qty: "", discount_pct: 0, tax_pct: 5 };
    expect(buildLegacyInvoiceItems([line])[0].package_content_qty).toBeUndefined();
  });

  it("legacy kot items: only sent lines, billed in full", () => {
    expect(buildLegacyKotItems([{ kot_item_id: 4, qty: 2 }, { kot_item_id: null, qty: 1 }, { qty: 3 }] as any))
      .toEqual([{ id: 4, billed_qty: 2 }]);
  });

  it("legacy payload: posted, with KOT source only when KOTs exist", () => {
    const items: any[] = [{ product_id: 1 }];
    const withKot = buildLegacyInvoicePayload({ ...common, items, kotItems: [{ id: 4, billed_qty: 2 }] });
    expect(withKot).toMatchObject({
      status: "posted", auto_round_off: true, items,
      source_type: "kot", source_id: 12, source_ids: [11, 12], kot_items: [{ id: 4, billed_qty: 2 }],
    });
    const noKot = buildLegacyInvoicePayload({ ...common, activeKotIds: [], items, kotItems: [] });
    expect(noKot).not.toHaveProperty("source_type");
    expect(noKot).not.toHaveProperty("kot_items");
  });
});
