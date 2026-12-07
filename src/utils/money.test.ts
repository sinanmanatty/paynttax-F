import { describe, expect, it } from "vitest";
import { currencyDecimals, moneyTolerance, roundMoney } from "./money";
import { round2 } from "./taxCalculation";

describe("money", () => {
  it("knows the decimals of a currency", () => {
    expect(["INR", "KWD", "omr", "JPY", "", "\u20b9"].map((c) => currencyDecimals(c))).toEqual([2, 3, 3, 0, 2, 2]);
  });

  it("rounds half up at the currency's decimals", () => {
    expect(roundMoney(1.0005, 3)).toBe(1.001);
    expect(roundMoney(-1.0005, 3)).toBe(-1.001);
    expect(roundMoney(10.5, 0)).toBe(11);
    expect(roundMoney(119.175, 2)).toBe(119.18);
  });

  it("matches round2 exactly for 2 decimals", () => {
    for (let t = -3000; t <= 3000; t++) expect(roundMoney(t / 1000, 2)).toBe(round2(t / 1000));
  });

  it("uses half the smallest unit as tolerance", () => {
    expect([0, 2, 3].map((d) => moneyTolerance(d))).toEqual([0.5, 0.005, 0.0005]);
  });
});
