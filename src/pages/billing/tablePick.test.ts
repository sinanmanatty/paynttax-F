import { describe, expect, it } from "vitest";
import { linesToCarry, planTablePick, unsentItemCount } from "./tablePick";

const unsent = { sentToKot: false };
const sent = { sentToKot: true };
const base = {
  forCurrentOrder: false, isDineIn: true, currentTableId: null as number | null, activeKotIds: [] as number[],
  cart: [] as { sentToKot: boolean; isFeeLine?: boolean }[], tableId: 1 as number | null, tableIsRunning: false,
};

describe("planTablePick", () => {
  it("keeps items typed before the table was chosen, from New Order too", () => {
    expect(planTablePick({ ...base, cart: [unsent] })).toBe("attach");
    expect(planTablePick({ ...base, cart: [unsent], forCurrentOrder: true })).toBe("attach");
  });
  it("adds them to the running order of an occupied table", () => {
    expect(planTablePick({ ...base, cart: [unsent], tableIsRunning: true })).toBe("join");
  });
  it("moves an unsent order to another free table when asked from the cart", () => {
    expect(planTablePick({ ...base, cart: [unsent], currentTableId: 2, forCurrentOrder: true })).toBe("attach");
  });
  it("asks before clearing items of another order", () => {
    expect(planTablePick({ ...base, cart: [unsent], currentTableId: 2 })).toBe("ask");
    expect(planTablePick({ ...base, cart: [sent, unsent], currentTableId: 2, activeKotIds: [9] })).toBe("ask");
    expect(planTablePick({ ...base, cart: [unsent], isDineIn: false })).toBe("ask");
    expect(planTablePick({ ...base, cart: [unsent], currentTableId: 2, tableId: null })).toBe("ask");
  });
  it("does nothing when the same table is tapped with unsent items", () => {
    expect(planTablePick({ ...base, cart: [sent, unsent], currentTableId: 1, activeKotIds: [9], tableIsRunning: true })).toBe("stay");
  });
  it("opens the table when nothing is unsent", () => {
    expect(planTablePick(base)).toBe("open");
    expect(planTablePick({ ...base, cart: [sent], currentTableId: 2, activeKotIds: [9] })).toBe("open");
    expect(planTablePick({ ...base, cart: [{ sentToKot: false, isFeeLine: true }] })).toBe("open");
  });
  it("picks a table for a still empty order", () => {
    expect(planTablePick({ ...base, forCurrentOrder: true })).toBe("attach");
    expect(planTablePick({ ...base, forCurrentOrder: true, tableIsRunning: true })).toBe("join");
  });
});

describe("linesToCarry", () => {
  const line = (over: object) => ({ line_key: "5::A::0", product_name: "x", qty: 1, unit: "Nos", rate: 1, tax_pct: 0,
    discount_pct: 0, sentToKot: false, ...over });
  it("carries unsent items and typed charges with their notes, never automatic fees or sent lines", () => {
    const out = linesToCarry([
      line({ specification: "no nuts" }), line({ line_key: "charge::1", isFeeLine: true }),
      line({ line_key: "fee::packaging", isFeeLine: true }), line({ line_key: "kot::1", sentToKot: true }),
    ]);
    expect(out.map((l) => l.line_key)).toEqual(["carried::0::5::A::0", "carried::1::charge::1"]);
    expect(out[0].specification).toBe("no nuts");
    expect(unsentItemCount(out)).toBe(1);
  });
});
