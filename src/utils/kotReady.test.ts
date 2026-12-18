import { describe, expect, it } from "vitest";
import { isKotFoodReady, newlyReadyIds, readyKotsFor, type ReadyKot } from "./kotReady";

const kot = (over: Partial<ReadyKot> = {}): ReadyKot => ({
  id: 1,
  table_id: 5,
  is_cancelled: false,
  billing_state: "not_billed",
  created_by_user_id: 7,
  items: [{ line_status: "completed", kitchen_id: 2 }],
  ...over,
});

describe("isKotFoodReady", () => {
  it("is ready when every kitchen line is completed", () => {
    expect(isKotFoodReady(kot({ items: [{ line_status: "completed", kitchen_id: 1 }, { line_status: "completed", kitchen_id: 2 }] }))).toBe(true);
  });

  it("is not ready while a kitchen line is pending or in progress", () => {
    expect(isKotFoodReady(kot({ items: [{ line_status: "completed", kitchen_id: 1 }, { line_status: "in_progress", kitchen_id: 2 }] }))).toBe(false);
    expect(isKotFoodReady(kot({ items: [{ line_status: "pending", kitchen_id: 2 }] }))).toBe(false);
  });

  it("ignores cancelled lines and lines with no kitchen", () => {
    expect(isKotFoodReady(kot({ items: [{ line_status: "completed", kitchen_id: 1 }, { line_status: "cancelled", kitchen_id: 2 }] }))).toBe(true);
    expect(isKotFoodReady(kot({ items: [{ line_status: "completed", kitchen_id: 1 }, { line_status: "pending", kitchen_id: null }] }))).toBe(true);
  });

  it("is never ready for a KOT that never went to a kitchen", () => {
    expect(isKotFoodReady(kot({ items: [{ line_status: "completed", kitchen_id: null }] }))).toBe(false);
    expect(isKotFoodReady(kot({ items: [] }))).toBe(false);
  });

  it("is not ready once cancelled, merged away or fully billed", () => {
    expect(isKotFoodReady(kot({ is_cancelled: true }))).toBe(false);
    expect(isKotFoodReady(kot({ merged_into_kot_id: 9 }))).toBe(false);
    expect(isKotFoodReady(kot({ billing_state: "fully_billed" }))).toBe(false);
  });
});

describe("readyKotsFor", () => {
  const mine = kot({ id: 1, created_by_user_id: 7 });
  const theirs = kot({ id: 2, created_by_user_id: 8 });
  const legacy = kot({ id: 3, created_by_user_id: null });
  const noTable = kot({ id: 4, table_id: null });

  it("gives a waiter only the orders they rang in", () => {
    expect(readyKotsFor([mine, theirs, legacy, noTable], { userId: 7, staffRole: "waiter" }).map((k) => k.id)).toEqual([1]);
  });

  it("gives a waiter nothing when the login is unknown", () => {
    expect(readyKotsFor([mine, legacy], { userId: null, staffRole: "waiter" })).toEqual([]);
  });

  it("gives the owner and other roles every table", () => {
    expect(readyKotsFor([mine, theirs, legacy, noTable], { userId: null, staffRole: null }).map((k) => k.id)).toEqual([1, 2, 3]);
    expect(readyKotsFor([mine, theirs], { userId: 3, staffRole: "cashier" }).map((k) => k.id)).toEqual([1, 2]);
  });
});

describe("newlyReadyIds", () => {
  it("announces nothing on the first load", () => {
    expect(newlyReadyIds(null, [kot({ id: 1 })])).toEqual([]);
  });

  it("announces only KOTs that were not ready before", () => {
    expect(newlyReadyIds(new Set([1]), [kot({ id: 1 }), kot({ id: 2 })])).toEqual([2]);
  });
});
