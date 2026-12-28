import { afterEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }));
vi.mock("../../api/api", () => ({ default: api }));

import { cancelKot, closePrintJob, createKot, refireKotItem, reprintKot, undoKotRefire, updateKotItemStatus } from "./kotMasterService";

const HERE = { headers: { "X-Kot-Browser-Print": "1" } };
afterEach(() => vi.clearAllMocks());

describe("who prints the kitchen slips", () => {
  it("tells the server only when this screen prints what the print PC leaves out", () => {
    createKot({ a: 1 }, undefined, true);
    cancelKot(5, { reason: "x" }, true);
    updateKotItemStatus(5, 6, "cancelled", { reason: "x" }, true);
    undoKotRefire(5, 7, "x", true);
    expect(api.post.mock.calls[0]).toEqual(["/kot", { a: 1 }, HERE]);
    expect(api.put.mock.calls.map((c) => c[2])).toEqual([HERE, HERE, HERE]);
    refireKotItem(5, 6, {}, 900, true);
    expect(api.post).toHaveBeenLastCalledWith("/kot/5/items/6/refire", {}, { timeout: 900, ...HERE });
  });

  it("says nothing for a phone or a kitchen screen", () => {
    createKot({ a: 1 });
    createKot({ a: 1 }, 900);
    updateKotItemStatus(5, 6, "completed");
    expect(api.post.mock.calls.map((c) => c[2])).toEqual([undefined, { timeout: 900 }]);
    expect(api.put.mock.calls[0][2]).toBeUndefined();
  });

  it("asks for a reprint of one station or of all, and for the slip on the till's paper", () => {
    reprintKot(5, "key", 7);
    reprintKot(5, "key", null);
    expect(api.post.mock.calls).toEqual([
      ["/kot/5/reprint", { idempotency_key: "key", kitchen_id: 7 }, HERE], ["/kot/5/reprint", { idempotency_key: "key" }, HERE],
    ]);
    closePrintJob(3, 58);
    closePrintJob(3);
    expect(api.post.mock.calls.slice(2).map((c) => c[1])).toEqual([{ paper_mm: 58 }, {}]);
  });
});
