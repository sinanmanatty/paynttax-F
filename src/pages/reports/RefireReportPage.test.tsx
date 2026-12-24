import { describe, expect, it } from "vitest";
import { toRefireRow } from "./RefireReportPage";

const refire = {
  id: 1, refire_no: "RF-0001", kot_id: 3, kot_no: "KOT-0003", item_id: 11, product_name: "Tikka", qty: 1, unit: "Nos", specification: null,
  kitchen_id: 7, reason_code: "burnt" as const, reason: "Burnt", note: "hurry", status: "completed" as const, approved_by: "Asha",
  created_at: "2026-12-24T06:00:00Z", completed_at: null, cancelled_at: null, cancelled_by: null, cancel_reason: null, cost: 45.5,
};

describe("toRefireRow", () => {
  it("carries who, why, the original KOT and the food cost", () => {
    expect(toRefireRow(refire)).toMatchObject({
      refireNo: "RF-0001", kotId: 3, kotNo: "KOT-0003", dish: "Tikka", qty: "1", reason: "Burnt", note: "hurry",
      approvedBy: "Asha", cost: "45.50", status: "completed", undone: false,
    });
  });

  it("marks an undone refire, whose cost is not counted, and a dish without stock", () => {
    expect(toRefireRow({ ...refire, status: "cancelled", cancelled_by: "Ravi", cancel_reason: "Dish was fine" }))
      .toMatchObject({ undone: true, note: "Undone by Ravi: Dish was fine" });
    expect(toRefireRow({ ...refire, cost: null, qty: 0.5, unit: "Kg" })).toMatchObject({ cost: "-", qty: "0.5 Kg" });
  });
});
