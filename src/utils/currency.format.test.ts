import { describe, expect, it } from "vitest";
import { formatMoney, numberLocale } from "./currency";

describe("amount grouping follows the currency", () => {
  it("uses lakh grouping for INR and million grouping for others", () => {
    expect(formatMoney(1234567.5, "INR")).toBe("12,34,567.50");
    expect(formatMoney(1234567.5, "AED")).toBe("1,234,567.50");
    expect(formatMoney(1234567.5, "EUR")).toBe("1,234,567.50");
  });

  it("treats the legacy rupee sign as INR and defaults to the company currency", () => {
    expect(numberLocale("\u20b9")).toBe("en-IN");
    expect(formatMoney(100000)).toBe("1,00,000.00"); // test setup: INR company
  });

  it("rounds halves up and keeps zero for missing values", () => {
    expect(formatMoney(1.005, "AED")).toBe("1.01");
    expect(formatMoney(undefined, "AED")).toBe("0.00");
  });
});
