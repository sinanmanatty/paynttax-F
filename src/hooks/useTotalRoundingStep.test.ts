import { describe, expect, it } from "vitest";
import { roundOffFor } from "./useTotalRoundingStep";

describe("roundOffFor", () => {
  it("is zero when rounding is off", () => {
    expect(roundOffFor(123.37, 0)).toBe(0);
  });
  it("rounds to the nearest 1, half up", () => {
    expect(roundOffFor(123.37, 1)).toBe(-0.37);
    expect(roundOffFor(123.5, 1)).toBe(0.5);
    expect(roundOffFor(123.49, 1)).toBe(-0.49);
    expect(roundOffFor(100, 1)).toBe(0);
  });
  it("rounds to the nearest 0.05", () => {
    expect(roundOffFor(10.02, 0.05)).toBe(-0.02);
    expect(roundOffFor(10.03, 0.05)).toBe(0.02);
    expect(roundOffFor(10.05, 0.05)).toBe(0);
  });
});
