import { describe, expect, it } from "vitest";
import { groupKotsByOrder, roundsOfSameOrder } from "./kotOrderGroups";

const kot = (id: number, extra: Record<string, unknown> = {}) => ({
  id,
  billing_state: "not_billed",
  items: [{ qty: 1, billed_qty: 0, line_status: "pending" }],
  ...extra,
});
const ids = (groups: { id: number }[][]) => groups.map((g) => g.map((k) => k.id));

describe("kitchen rounds of one order", () => {
  it("groups V2 rounds by pos_order_id, oldest round first", () => {
    const rows = [kot(3, { pos_order_id: 7 }), kot(2, { pos_order_id: 8 }), kot(1, { pos_order_id: 7 })];
    expect(ids(groupKotsByOrder(rows))).toEqual([[1, 3], [2]]);
    expect(roundsOfSameOrder(rows, 3).map((k) => k.id)).toEqual([1, 3]);
  });

  it("groups pre-V2 takeaway rounds by order type and token", () => {
    const meta = { token_number: "T-7" };
    const rows = [
      kot(2, { order_type_id: 5, order_meta_json: meta }),
      kot(1, { order_type_id: 5, order_meta_json: meta }),
      kot(3, { order_type_id: 6, order_meta_json: meta }),
    ];
    expect(ids(groupKotsByOrder(rows))).toEqual([[1, 2], [3]]);
  });

  it("does not merge the same token from different days", () => {
    const meta = { token_number: "T-1" };
    const rows = [
      kot(1, { order_type_id: 5, order_meta_json: meta, kot_date: "2026-12-20T08:00:00Z" }),
      kot(2, { order_type_id: 5, order_meta_json: meta, kot_date: "2026-12-22T08:00:00Z" }),
    ];
    expect(ids(groupKotsByOrder(rows))).toEqual([[1], [2]]);
    expect(roundsOfSameOrder(rows, 2).map((k) => k.id)).toEqual([2]);
  });

  it("keeps unrelated KOTs apart and leaves out billed or cancelled rounds", () => {
    const rows = [
      kot(1),
      kot(2),
      kot(3, { pos_order_id: 9, billing_state: "fully_billed" }),
      kot(4, { pos_order_id: 9, is_cancelled: true }),
      kot(5, { pos_order_id: 9 }),
    ];
    expect(roundsOfSameOrder(rows, 1).map((k) => k.id)).toEqual([1]);
    expect(roundsOfSameOrder(rows, 5).map((k) => k.id)).toEqual([5]);
  });
});
