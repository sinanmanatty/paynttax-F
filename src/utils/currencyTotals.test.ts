import { describe, expect, it } from "vitest";
import { formatCurrencyTotals, mergeCurrencyTotals } from "./currencyTotals";

describe("currency totals", () => {
  it("adds amounts per currency, never across currencies", () => {
    expect(mergeCurrencyTotals([{ INR: 100.5 }, { INR: 50, AED: 20 }, undefined, {}])).toEqual({
      INR: 150.5,
      AED: 20,
    });
  });

  it("shows each currency with its code, sorted", () => {
    expect(formatCurrencyTotals({ INR: 1234.5, AED: 20 })).toBe("AED 20.00 · INR 1,234.50");
  });

  it("shows 0.00 when nothing was invoiced", () => {
    expect(formatCurrencyTotals({})).toBe("0.00");
    expect(formatCurrencyTotals(undefined)).toBe("0.00");
  });
});
