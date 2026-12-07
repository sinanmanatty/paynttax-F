import { describe, expect, it } from "vitest";
import { allocateComponentDisplay } from "./taxComponentPreview";

const amounts = (values: number[], decimals?: number) =>
  allocateComponentDisplay(values.map((amount) => ({ amount })), decimals).map((row) => row.amount);

describe("allocateComponentDisplay", () => {
  it("makes the shown halves add up to the shown tax", () => {
    expect(amounts([9.045, 9.045])).toEqual([9.05, 9.04]);
    expect(amounts([1.525, 1.525])).toEqual([1.53, 1.52]);
  });
  it("leaves exact amounts unchanged", () => {
    expect(amounts([9, 9])).toEqual([9, 9]);
    expect(amounts([2.6])).toEqual([2.6]);
    expect(amounts([])).toEqual([]);
  });
  it("follows the currency decimals", () => {
    expect(amounts([0.5025, 0.5025], 3)).toEqual([0.503, 0.502]);
  });
});
