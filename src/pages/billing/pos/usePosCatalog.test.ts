import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { usePosCatalog } from "./usePosCatalog";
import { COMBOS_CATEGORY_KEY } from "../../../services/inventory/bundleCatalog";

const products = [
  { id: 1, name: "Rice", product_code: "R1", price: 10, category: "Grocery" },
  { id: 2, name: "Soap", product_code: "S1", price: 5, category: "Home" },
  { id: 3, name: "Flour raw", product_code: "F1", price: 3, item_type: "raw_material", category: "Grocery" },
  { id: 4, name: "Phone", product_code: "P1", price: 900, category: "Electronics", tracking_mode: "imei" },
];

const base = {
  products,
  masterCategories: [{ id: 9, name: "Toys" }],
  bundles: [],
  stockByProductId: new Map<number, number>([[1, 4]]),
  canUseSerializedInventory: false,
  search: "",
  selectedCategory: "",
  setSelectedCategory: vi.fn(),
};

const run = (over: Partial<typeof base> = {}) =>
  renderHook((p) => usePosCatalog(p), { initialProps: { ...base, ...over } });

describe("usePosCatalog", () => {
  it("hides raw materials and serial/imei items when serials are not allowed", () => {
    const { result } = run();
    expect(result.current.productsForPos.map((p: any) => p.id)).toEqual([1, 2]);
  });

  it("shows serial/imei items when allowed, still hides raw materials", () => {
    const { result } = run({ canUseSerializedInventory: true });
    expect(result.current.productsForPos.map((p: any) => p.id)).toEqual([1, 2, 4]);
  });

  it("fills stock from the stock map", () => {
    const { result } = run();
    expect(result.current.productsForPos[0].stock).toBe(4);
  });

  it("filters by search over name, code and category", () => {
    expect(run({ search: "rice" }).result.current.searchedProducts.map((p: any) => p.id)).toEqual([1]);
    expect(run({ search: "s1" }).result.current.searchedProducts.map((p: any) => p.id)).toEqual([2]);
    expect(run({ search: "home" }).result.current.searchedProducts.map((p: any) => p.id)).toEqual([2]);
  });

  it("lists Combos first, then categories with counts, including empty master categories", () => {
    const { result } = run();
    const opts = result.current.categoryOptions;
    expect(opts[0].key).toBe(COMBOS_CATEGORY_KEY);
    expect(opts.slice(1).map((o: any) => [o.name, o.count])).toEqual([
      ["Grocery", 1],
      ["Home", 1],
      ["Toys", 0],
    ]);
  });

  it("filters by selected category, case-insensitively", () => {
    const { result } = run({ selectedCategory: "home" });
    expect(result.current.filteredProducts.map((p: any) => p.id)).toEqual([2]);
  });

  it("shows no products when the Combos category is selected", () => {
    const { result } = run({ selectedCategory: COMBOS_CATEGORY_KEY });
    expect(result.current.filteredProducts).toEqual([]);
  });

  it("resets the selected category when it no longer exists", () => {
    const setSelectedCategory = vi.fn();
    run({ selectedCategory: "Gone", setSelectedCategory });
    expect(setSelectedCategory).toHaveBeenCalledWith("");
  });

  it("keeps the selected category when it exists", () => {
    const setSelectedCategory = vi.fn();
    run({ selectedCategory: "Grocery", setSelectedCategory });
    expect(setSelectedCategory).not.toHaveBeenCalled();
  });
});
