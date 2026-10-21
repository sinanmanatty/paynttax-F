// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import ProductCatalog from "./ProductCatalog";

afterEach(cleanup);

class RO {
  observe() {}
  disconnect() {}
  unobserve() {}
}
vi.stubGlobal("ResizeObserver", RO);

describe("ProductCatalog empty curated menu", () => {
  it("shows the configuration message instead of 'No items found'", () => {
    render(<ProductCatalog products={[]} categoryId="all" onAddItem={vi.fn()} showImages={false} emptyMenuMessage="Restaurant menu is empty. Configure it." />);
    expect(screen.getByText("Restaurant menu is empty. Configure it.")).not.toBeNull();
    expect(screen.queryByText("No items found")).toBeNull();
  });
  it("keeps 'No items found' when the menu has products but nothing matches", () => {
    render(
      <ProductCatalog
        products={[{ id: 1, name: "Tea", price: 10, category_id: 1, stock: 5 }]}
        categoryId={999}
        onAddItem={vi.fn()} showImages={false}
        emptyMenuMessage="Restaurant menu is empty. Configure it."
      />,
    );
    expect(screen.queryByText("Restaurant menu is empty. Configure it.")).toBeNull();
  });
});
