import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import ProductGrid from "./ProductGrid";

const props = { products: [], addToCart: () => {}, layout: "normal" as const, onEditProduct: () => {} };

afterEach(cleanup);

describe("ProductGrid empty state", () => {
  it("shows a loading message, not 'No items found', while the request is pending", () => {
    render(<ProductGrid {...props} loading />);
    expect(screen.getByText("Loading items...")).toBeTruthy();
    expect(screen.queryByText("No items found")).toBeNull();
  });
  it("shows 'No items found' once loading finished with no products", () => {
    render(<ProductGrid {...props} loading={false} />);
    expect(screen.getByText("No items found")).toBeTruthy();
  });
});
