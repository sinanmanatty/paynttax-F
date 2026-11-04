import { describe, expect, it } from "vitest";
import { hasPayableItems } from "./posCheckoutGuards";

describe("hasPayableItems", () => {
  it("is false for an empty or missing cart", () => {
    expect(hasPayableItems([])).toBe(false);
    expect(hasPayableItems(undefined)).toBe(false);
  });
  it("is false when every line has zero quantity", () => {
    expect(hasPayableItems([{ qty: 0 }, { qty: "0" }, {}])).toBe(false);
  });
  it("is true when at least one line has quantity", () => {
    expect(hasPayableItems([{ qty: 0 }, { qty: 2 }])).toBe(true);
  });
});
