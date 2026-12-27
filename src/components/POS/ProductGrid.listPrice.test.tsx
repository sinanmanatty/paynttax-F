import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import ProductGrid from "./ProductGrid";

const biscuit = { id: 7, name: "Biscuit", product_name: "Biscuit", price: 120, stock: 5 };
const props = { products: [biscuit], addToCart: () => {}, layout: "normal" as const, onEditProduct: () => {} };

afterEach(cleanup);

// Staff flow test 2026-12-26: the tile showed 120 while the bill line got the default price list's 108.
describe("ProductGrid tile price", () => {
  it("shows the price list's price when the item has one", () => {
    render(<ProductGrid {...props} listPrices={{ 7: 108 }} />);
    expect(screen.getByText(/108\.00/)).toBeTruthy();
    expect(screen.queryByText(/120\.00/)).toBeNull();
  });

  it("shows the item's own price when no list prices it", () => {
    render(<ProductGrid {...props} listPrices={{ 8: 50 }} />);
    expect(screen.getByText(/120\.00/)).toBeTruthy();
  });
});
