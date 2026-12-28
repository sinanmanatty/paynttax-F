import { describe, expect, it } from "vitest";
import { leftForBrowser, slipEvent, slipReason, slipTitle, type SlipProblem } from "./kitchenPrint";

const slip = (over: Partial<SlipProblem> = {}): SlipProblem => ({
  id: 1, kot_id: 9, kot_no: "KOT-0009", event_type: "new", kitchen_name: "Grill", table_name: "T4", token: null, copy_no: 1, total_copies: 1,
  status: "failed", error: "No printer mapped for station", created_at: "2026-12-28T08:00:00Z", ...over,
});

describe("what the browser still prints", () => {
  const items = [{ name: "Tikka", kitchen_id: 1 }, { name: "Soda", kitchen_id: 2 }, { name: "Special", kitchen_id: null }];
  const names = (answer: Parameters<typeof leftForBrowser>[1]) => leftForBrowser(items, answer).map((i) => i.name);

  it("leaves out the stations the print PC took, and nothing else", () => {
    expect(names({ direct_print_kitchen_ids: [1] })).toEqual(["Soda", "Special"]);
    expect(names({ direct_print_kitchen_ids: [1, 2] })).toEqual(["Special"]);
  });

  it("is everything when the outlet is switched off, or the server is older and does not say", () => {
    for (const answer of [{ direct_print_kitchen_ids: [] }, {}, null, undefined]) expect(names(answer)).toEqual(["Tikka", "Soda", "Special"]);
  });
});

describe("a slip on the list", () => {
  it("names station, place and KOT, and tells a token from a table", () => {
    expect(slipTitle(slip())).toBe("Grill · Table T4 · KOT-0009");
    expect(slipTitle(slip({ table_name: null, token: "TA-3", kitchen_name: null }))).toBe("Kitchen · Token TA-3 · KOT-0009");
    expect(slipEvent(slip({ event_type: "void", copy_no: 2, total_copies: 2 }))).toBe("Cancelled dish, copy 2 of 2");
  });

  it("says whether it waits, failed, or nobody knows", () => {
    expect(slipReason(slip())).toBe("No printer mapped for station");
    expect(slipReason(slip({ status: "queued", error: "The printer is out of paper" }))).toBe("Waiting. The printer is out of paper");
    expect(slipReason(slip({ status: "queued", error: null }))).toBe("Waiting for the print PC");
    expect(slipReason(slip({ status: "unknown", error: "x" }))).toMatch(/Look at the printer first/);
  });
});
