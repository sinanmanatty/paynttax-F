// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import ProductCatalog from "./ProductCatalog";

afterEach(cleanup);
class RO { observe() {} disconnect() {} unobserve() {} }
vi.stubGlobal("ResizeObserver", RO);

describe("ProductCatalog zero price", () => {
  it("says 'Price not set' instead of a misleading 0.00", () => {
    const products = [
      { id: 1, name: "Burger", price: 239, category_id: 1 },
      { id: 2, name: "puffs", price: 0, category_id: 1 },
    ];
    render(<ProductCatalog products={products as never} categoryId="all" onAddItem={() => {}} showImages={false} />);
    expect(screen.getAllByTestId("price-not-set")).toHaveLength(1);
  });
});
