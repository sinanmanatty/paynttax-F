import { describe, expect, it } from "vitest";
import { fieldWidthAdvisory } from "./dotMatrixFieldWidth";

describe("dot-matrix field width advisory", () => {
  it("warns for the narrow saved date (52) and rate (64) widths at 11px", () => {
    expect(fieldWidthAdvisory("date", 52, 11)?.message).toMatch(/Field may clip/);
    expect(fieldWidthAdvisory("rate", 64, 11)?.message).toMatch(/Consider increasing width/);
  });

  it("is quiet when the width is realistic", () => {
    expect(fieldWidthAdvisory("date", 90, 11)).toBeNull();
    expect(fieldWidthAdvisory("grand-total", 120, 11)).toBeNull();
    expect(fieldWidthAdvisory("customer-tax-id", 230, 11)).toBeNull();
  });

  it("accounts for the font size", () => {
    expect(fieldWidthAdvisory("invoice", 100, 11)).toBeNull();
    expect(fieldWidthAdvisory("invoice", 100, 16)).not.toBeNull();
  });

  it("suggestion is enough to clear its own warning", () => {
    for (const id of ["date", "rate", "invoice", "customer-tax-id", "tax-amount"]) {
      const a = fieldWidthAdvisory(id, 30, 11)!;
      expect(a.suggestedWidth % 5).toBe(0);
      expect(fieldWidthAdvisory(id, a.suggestedWidth, 11)).toBeNull();
    }
  });

  it("does not judge free-text or unknown fields, nor bad input", () => {
    expect(fieldWidthAdvisory("customer", 10, 11)).toBeNull();
    expect(fieldWidthAdvisory("description", 10, 11)).toBeNull();
    expect(fieldWidthAdvisory("date", NaN, 11)).toBeNull();
    expect(fieldWidthAdvisory("date", 52, 0)).toBeNull();
  });
});
