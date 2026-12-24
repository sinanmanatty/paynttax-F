import { describe, it, expect } from "vitest";
import { equalShare, nextEqualShare } from "./equalSplit";

const r2 = (n: number) => Math.round(n * 100) / 100;
const r0 = (n: number) => Math.round(n);

function allShares(total: number, guests: number, round: (n: number) => number) {
  const out: number[] = [];
  let remaining = total;
  for (let i = 0; i < 20 && remaining > 0; i++) {
    const s = nextEqualShare(total, remaining, guests, round);
    out.push(s);
    remaining = round(remaining - s);
  }
  return out;
}

describe("equal split", () => {
  it("splits evenly when it divides", () => {
    expect(allShares(300, 3, r2)).toEqual([100, 100, 100]);
  });

  it("last guest absorbs the rounding remainder", () => {
    const shares = allShares(100, 3, r2);
    expect(shares).toEqual([33.33, 33.33, 33.34]);
    expect(r2(shares.reduce((a, b) => a + b, 0))).toBe(100);
  });

  it("a share that rounds up does not charge one guest for two", () => {
    expect(allShares(200, 3, r2)).toEqual([66.67, 66.67, 66.66]);
    expect(allShares(999.99, 4, r2)).toEqual([250, 250, 250, 249.99]);
  });

  it("works with whole-number rounding", () => {
    const shares = allShares(100, 3, r0);
    expect(shares).toEqual([33, 33, 34]);
  });

  it("always produces exactly N shares summing to the total", () => {
    for (const [t, n] of [[999.99, 4], [1234.5, 7], [50, 2], [10.01, 3]] as const) {
      const shares = allShares(t, n, r2);
      expect(shares.length).toBe(n);
      expect(r2(shares.reduce((a, b) => a + b, 0))).toBe(t);
    }
  });

  it("one guest or bad guest count takes the whole remainder", () => {
    expect(nextEqualShare(100, 100, 1, r2)).toBe(100);
    expect(nextEqualShare(100, 100, NaN, r2)).toBe(100);
    expect(equalShare(100, 1, r2)).toBe(100);
  });

  it("nothing left means no share", () => {
    expect(nextEqualShare(100, 0, 3, r2)).toBe(0);
  });
});
