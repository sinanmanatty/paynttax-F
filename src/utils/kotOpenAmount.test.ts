import { describe, expect, it } from "vitest";
import { kotOpenAmount, openOrderAmount } from "./kotOpenAmount";
import { kotsForTable } from "../components/POS/TableGridPicker";

describe("kotOpenAmount", () => {
  it("uses the unbilled amount, not the historical total, after an item cancellation", () => {
    // KOT-0009: Dosa 80 + Coffee 60; coffee cancelled -> header still 140.
    expect(kotOpenAmount({ grand_total: 140, unbilled_grand_total: 80 })).toBe(80);
  });
  it("a fully cancelled-lines KOT is open for 0, not its historical amount", () => {
    expect(kotOpenAmount({ grand_total: 50, unbilled_grand_total: 0 })).toBe(0);
  });
  it("falls back to grand_total for an older backend response", () => {
    expect(kotOpenAmount({ grand_total: 140 })).toBe(140);
    expect(kotOpenAmount({ grand_total: 140, unbilled_grand_total: null })).toBe(140);
    expect(kotOpenAmount({})).toBe(0);
  });
  it("table card total sums open amounts of the running KOTs only", () => {
    const kots = [
      { id: 1, table_id: 3, is_cancelled: false, billing_state: "not_billed" as const, grand_total: 140, unbilled_grand_total: 80 },
      { id: 2, table_id: 3, is_cancelled: false, billing_state: "partially_billed" as const, grand_total: 200, unbilled_grand_total: 100 },
      { id: 3, table_id: 3, is_cancelled: false, billing_state: "fully_billed" as const, grand_total: 500, unbilled_grand_total: 0 },
      { id: 4, table_id: 3, is_cancelled: true, billing_state: "not_billed" as const, grand_total: 90, unbilled_grand_total: 0 },
    ];
    const running = kotsForTable(kots, 3);
    expect(running.map((k) => k.id)).toEqual([1, 2]);
    expect(running.reduce((s, k) => s + kotOpenAmount(k), 0)).toBe(180);
  });
});

import { kotHasNoActiveItems } from "./kotOpenAmount";

describe("fully cancelled KOT", () => {
  const dead = { grand_total: 100, items: [{ line_status: "cancelled", qty: 2 }] };
  it("detects a KOT with no active items and reports 0 open amount", () => {
    expect(kotHasNoActiveItems(dead)).toBe(true);
    expect(kotOpenAmount(dead)).toBe(0);
  });
  it("partially cancelled KOT keeps its amount", () => {
    const k = { grand_total: 100, unbilled_grand_total: 60, items: [{ line_status: "cancelled", qty: 1 }, { line_status: "pending", qty: 1 }] };
    expect(kotHasNoActiveItems(k)).toBe(false);
    expect(kotOpenAmount(k)).toBe(60);
  });
  it("missing or empty item data is unknown, amount unchanged", () => {
    expect(kotHasNoActiveItems({})).toBe(false);
    expect(kotHasNoActiveItems({ items: [] })).toBe(false);
    expect(kotHasNoActiveItems({ items: [{}, {}] })).toBe(false);          // lines without qty/status = unknown
    expect(kotHasNoActiveItems({ items: [{ line_status: "pending", qty: 0 }] })).toBe(true);
    expect(kotOpenAmount({ grand_total: 80 })).toBe(80);
  });
});

describe("openOrderAmount", () => {
  it("adds the order's charges once, however many kitchen rounds it has", () => {
    const round = { unbilled_grand_total: 105, order_charges_total: 31.5 };
    expect(openOrderAmount([round])).toBe(136.5);
    expect(openOrderAmount([round, { unbilled_grand_total: 42, order_charges_total: 31.5 }])).toBe(178.5);
  });
  it("adds the charges of each order when a table has two", () => {
    const round = (pos_order_id: number, order_charges_total: number) => ({ unbilled_grand_total: 100, pos_order_id, order_charges_total });
    expect(openOrderAmount([round(1, 10), round(1, 10), round(2, 7)])).toBe(317);
  });
  it("is just the rounds when there are no charges or an older backend sends none", () => {
    expect(openOrderAmount([{ unbilled_grand_total: 105 }, { unbilled_grand_total: 42, order_charges_total: 0 }])).toBe(147);
  });
});
