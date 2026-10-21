// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import ProductCatalog from "./ProductCatalog";

afterEach(cleanup);
class RO { observe() {} disconnect() {} unobserve() {} }
vi.stubGlobal("ResizeObserver", RO);

const mount = (extra: Record<string, unknown>) =>
  render(<ProductCatalog products={[]} categoryId="all" onAddItem={() => {}} showImages={false} {...(extra as object)} />);

describe("ProductCatalog loading/error states", () => {
  it("shows a loader, not 'No items found', while the catalog request is in flight", () => {
    mount({ loading: true });
    expect(screen.getByText("Loading menu…")).toBeTruthy();
    expect(screen.queryByText("No items found")).toBeNull();
  });
  it("shows the error message when loading failed", () => {
    mount({ loading: false, emptyMenuMessage: "Could not load menu items." });
    expect(screen.getByText("Could not load menu items.")).toBeTruthy();
  });
  it("loaded and truly empty still says No items found", () => {
    mount({ loading: false });
    expect(screen.getByText("No items found")).toBeTruthy();
  });
});
