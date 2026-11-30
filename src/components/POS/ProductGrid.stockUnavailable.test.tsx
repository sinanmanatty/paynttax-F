import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import ProductGrid from "./ProductGrid";

const props = { addToCart: () => {}, layout: "normal" as const, onEditProduct: () => {} };
const rice = { id: 1, name: "Rice", price: 10, item_type: "product" };

afterEach(cleanup);

describe("ProductGrid when stock could not be loaded", () => {
  it("labels the item 'Stock Unavailable' instead of out of stock", () => {
    render(<ProductGrid {...props} products={[{ ...rice, stock: null }]} />);
    expect(screen.getByText("Stock Unavailable")).toBeTruthy();
    expect(screen.queryByText("Out of Stock")).toBeNull();
    expect(screen.queryByText("Low Stock")).toBeNull();
  });
  it("still shows 'Out of Stock' for a known zero", () => {
    render(<ProductGrid {...props} products={[{ ...rice, stock: 0 }]} />);
    expect(screen.getByText("Out of Stock")).toBeTruthy();
    expect(screen.queryByText("Stock Unavailable")).toBeNull();
  });
  it("shows no stock badge for a service item", () => {
    render(<ProductGrid {...props} products={[{ ...rice, item_type: "service", stock: null }]} />);
    expect(screen.queryByText("Stock Unavailable")).toBeNull();
  });
  it("lets a size with unknown stock be picked and says it is unavailable", () => {
    const addToCart = vi.fn();
    const variant = { ...rice, variant_group_key: "g", variant_label: "Half", stock: null };
    render(<ProductGrid {...props} addToCart={addToCart} products={[variant]} />);
    fireEvent.click(screen.getByTitle("Rice — choose a size"));
    expect(screen.getByText("Stock unavailable")).toBeTruthy();
    expect(screen.queryByText("Out of stock")).toBeNull();
    fireEvent.click(screen.getByText("Half"));
    expect(addToCart).toHaveBeenCalledWith(variant);
  });
});
