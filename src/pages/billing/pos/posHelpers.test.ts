import { describe, expect, it } from "vitest";
import {
  extractRows,
  getCategoryId,
  getCategoryName,
  isSameCategory,
  normalizeProduct,
  normalizeText,
} from "./posHelpers";

describe("POS helpers", () => {
  it("normalizeText trims, lowercases and survives empty values", () => {
    expect([normalizeText("  Fruit "), normalizeText(null), normalizeText(undefined), normalizeText(12)]).toEqual(["fruit", "", "", "12"]);
  });

  it("extractRows finds the list in every response shape the API uses", () => {
    const list = [{ id: 1 }];
    expect(extractRows({ data: { data: list } })).toBe(list);
    expect(extractRows({ data: list })).toBe(list);
    expect(extractRows({ data: { items: list } })).toBe(list);
    expect(extractRows({ data: { rows: list } })).toBe(list);
    expect(extractRows({ data: { data: { data: list } } })).toBe(list);
    expect(extractRows(null)).toEqual([]);
    expect(extractRows({ data: { data: "x" } })).toEqual([]);
  });

  it("reads category name and id from the different field names", () => {
    expect(getCategoryName({ name: "A" })).toBe("A");
    expect(getCategoryName({ category_name: "B" })).toBe("B");
    expect(getCategoryName({ label: "C" })).toBe("C");
    expect(getCategoryName({ title: "D" })).toBe("D");
    expect(getCategoryName(undefined)).toBe("");
    expect(getCategoryId({ category_id: 3 })).toBe(3);
    expect(getCategoryId({ categoryId: 4 })).toBe(4);
    expect(getCategoryId({ category: { id: 5 } })).toBe(5);
    expect(getCategoryId({})).toBeNull();
    expect(isSameCategory(" Dairy", "dairy ")).toBe(true);
    expect(isSameCategory("Dairy", "Meat")).toBe(false);
  });

  it("normalizeProduct picks the first available price", () => {
    expect(normalizeProduct({ id: 1, price: 5, selling_price_exc_tax: 9 }).price).toBe(5);
    expect(normalizeProduct({ id: 1, selling_price_exc_tax: 9, mrp: 12 }).price).toBe(9);
    expect(normalizeProduct({ id: 1, mrp: 12, purchase_cost: 7 }).price).toBe(12);
    expect(normalizeProduct({ id: 1, purchase_cost: 7 }).price).toBe(7);
    expect(normalizeProduct({ id: 1 }).price).toBe(0);
    expect(normalizeProduct({ id: 1, price: "abc" }).price).toBe(0);
  });

  it("normalizeProduct fills name, code, unit, category and tax", () => {
    const p = normalizeProduct({
      id: 2,
      item_name: "Milk",
      code: "M1",
      unit_name: "Ltr",
      category_name: "Dairy",
      category_id: 8,
      sale_tax_percent: 5,
    });
    expect(p).toMatchObject({ name: "Milk", product_name: "Milk", product_code: "M1", unit: "Ltr", category: "Dairy", category_id: 8, tax_pct: 5 });
    expect(normalizeProduct({ id: 3 })).toMatchObject({ name: "", product_code: "", unit: "Nos", category: "", tax_pct: 0 });
  });

  it("normalizeProduct prefers the Tax Master rate over the stored percent", () => {
    expect(normalizeProduct({ id: 4, default_sales_tax_id: 1, default_sales_tax_rate: 18, sale_tax_percent: 12 }).tax_pct).toBe(18);
    expect(normalizeProduct({ id: 4, sale_tax_percent: 12 }).tax_pct).toBe(12);
    expect(normalizeProduct({ id: 4, tax_rate: 7 }).tax_pct).toBe(7);
  });
});
