import { describe, expect, it } from "vitest";
import { isKdsStale, KDS_POLL_MS, kdsPollDelay } from "./kdsPolling";

describe("kitchen screen polling", () => {
  it("asks every 2.5 seconds while the server answers", () => {
    expect(kdsPollDelay(0)).toBe(2500);
  });

  it("waits longer after failures, but never more than 10 seconds", () => {
    expect([1, 2, 3, 50].map(kdsPollDelay)).toEqual([5000, 10000, 10000, 10000]);
  });

  it("calls the screen stale only after a missed answer, not between two normal ones", () => {
    const at = 1_000_000;
    expect(isKdsStale(null, at)).toBe(false);
    expect(isKdsStale(at, at + KDS_POLL_MS + 1000)).toBe(false);
    expect(isKdsStale(at, at + 13_000)).toBe(true);
  });
});
