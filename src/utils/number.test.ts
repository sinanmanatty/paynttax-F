import { describe, expect, it } from "vitest";
import { toNumber } from "./number";

describe("toNumber", () => {
  it("reads numbers and numeric text, and gives 0 for anything else", () => {
    expect([5, "12.5", "", null, undefined, "abc", NaN].map((v) => toNumber(v))).toEqual([5, 12.5, 0, 0, 0, 0, 0]);
  });
});
