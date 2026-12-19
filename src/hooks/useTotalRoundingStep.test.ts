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


describe("roundOffFor up / down", () => {
  it("rounds sales totals only in the chosen direction", () => {
    expect(roundOffFor(10.01, 0.05, "up")).toBe(0.04);
    expect(roundOffFor(10.04, 0.05, "down")).toBe(-0.04);
    expect(roundOffFor(99.01, 1, "up")).toBe(0.99);
    expect(roundOffFor(99.99, 1, "down")).toBe(-0.99);
  });

  it("leaves an aligned total alone despite float noise", () => {
    expect(roundOffFor(10.05, 0.05, "up")).toBe(0);
    expect(roundOffFor(10.05, 0.05, "down")).toBe(0);
    expect(roundOffFor(0.3, 0.05, "down")).toBe(0);
  });

  it("never rounds a payable away to nothing", () => {
    expect(roundOffFor(0.6, 1, "down")).toBe(0);
  });
});

describe("roundOffFor with 3 and 0 decimals", () => {
  it("works in the currency's smallest unit", () => {
    expect(roundOffFor(10.023, 0.05, "nearest", 3)).toBe(-0.023);
    expect(roundOffFor(10.023, 0.005, "up", 3)).toBe(0.002);
    expect(roundOffFor(10.4, 1, "up", 0)).toBe(0);
    expect(roundOffFor(10, 0.05, "nearest", 0)).toBe(0);
  });
});
