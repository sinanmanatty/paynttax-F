import { describe, expect, it } from "vitest";
import { extractRows, getCategoryId, getCategoryName } from "./catalogRows";

describe("extractRows", () => {
  it("reads the common envelope shapes", () => {
    expect(extractRows({ data: { data: [1, 2] } })).toEqual([1, 2]);
    expect(extractRows({ data: [3] })).toEqual([3]);
    expect(extractRows({ data: { data: { items: [4] } } })).toEqual([4]);
    expect(extractRows({ data: { data: { rows: [5] } } })).toEqual([5]);
    expect(extractRows({ data: { data: { data: [6] } } })).toEqual([6]);
  });
  it("returns an empty list for anything else", () => {
    expect(extractRows(undefined)).toEqual([]);
    expect(extractRows({ data: { data: { nope: 1 } } })).toEqual([]);
    expect(extractRows({ data: { data: "x" } })).toEqual([]);
  });
});

describe("getCategoryName / getCategoryId", () => {
  it("takes the first name field present", () => {
    expect(getCategoryName({ name: "A", label: "B" })).toBe("A");
    expect(getCategoryName({ category_name: "C" })).toBe("C");
    expect(getCategoryName({ title: "T" })).toBe("T");
    expect(getCategoryName(null)).toBe("");
  });
  it("finds the category id in the known places", () => {
    expect(getCategoryId({ category_id: 1 })).toBe(1);
    expect(getCategoryId({ categoryId: 2 })).toBe(2);
    expect(getCategoryId({ category: { id: 3 } })).toBe(3);
    expect(getCategoryId({})).toBeNull();
  });
});
