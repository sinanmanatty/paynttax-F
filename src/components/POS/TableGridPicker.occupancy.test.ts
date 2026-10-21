import { describe, expect, it } from "vitest";
import { kotsForTable, type ActiveKot } from "./TableGridPicker";

const kot = (over: Partial<ActiveKot> & { id: number }): ActiveKot => ({
  table_id: 1, is_cancelled: false, merged_into_kot_id: null,
  billing_state: "not_billed", grand_total: 100, unbilled_grand_total: 100, ...over,
});
const item = (line_status: string, qty = 1) => ({ line_status, qty });
const ids = (k: ActiveKot[]) => k.map((x) => x.id);

describe("kotsForTable occupancy", () => {
  it("genuine unbilled order stays occupied", () => {
    expect(ids(kotsForTable([kot({ id: 1, items: [item("pending")] })], 1))).toEqual([1]);
  });
  it("every line cancelled (kitchen cancel) frees the table", () => {
    expect(kotsForTable([kot({ id: 1, items: [item("cancelled"), item("cancelled")] })], 1)).toEqual([]);
  });
  it("direct-service line voided (only line) frees the table", () => {
    expect(kotsForTable([kot({ id: 1, items: [item("cancelled")] })], 1)).toEqual([]);
  });
  it("partially cancelled KOT stays occupied", () => {
    expect(ids(kotsForTable([kot({ id: 1, items: [item("cancelled"), item("pending")] })], 1))).toEqual([1]);
  });
  it("direct completed line keeps the table occupied until billed", () => {
    expect(ids(kotsForTable([kot({ id: 1, items: [item("completed")] })], 1))).toEqual([1]);
  });
  it("multi-KOT: dead round dropped, other open round keeps the table occupied", () => {
    const rows = [
      kot({ id: 1, items: [item("cancelled")] }),
      kot({ id: 2, items: [item("pending", 2)] }),
    ];
    expect(ids(kotsForTable(rows, 1))).toEqual([2]);
  });
  it("missing / unloaded / empty item data is NOT proof of cancellation", () => {
    expect(ids(kotsForTable([kot({ id: 1 })], 1))).toEqual([1]);
    expect(ids(kotsForTable([kot({ id: 2, items: [] })], 1))).toEqual([2]);
    expect(ids(kotsForTable([kot({ id: 3, items: undefined })], 1))).toEqual([3]);
  });
  it("existing rules unchanged: cancelled, merged, fully billed, other table", () => {
    const rows = [
      kot({ id: 1, is_cancelled: true }),
      kot({ id: 2, merged_into_kot_id: 9 }),
      kot({ id: 3, billing_state: "fully_billed" }),
      kot({ id: 4, table_id: 2 }),
    ];
    expect(kotsForTable(rows, 1)).toEqual([]);
  });
});
