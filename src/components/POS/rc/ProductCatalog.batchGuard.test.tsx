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

const base = { price: 10, stock: 50, category_id: 1, item_type: "product" };
const products = [
  { ...base, id: 1, name: "Plain Tea", requires_batch: false },
  { ...base, id: 2, name: "Batch Milk", requires_batch: true },
  { ...base, id: 3, name: "Serial Phone", requires_batch: false, tracking_mode: "serial" },
  { ...base, id: 4, name: "Imei Phone", requires_batch: false, tracking_mode: "imei" },
  { ...base, id: 5, name: "Legacy Coffee" },
];

describe("ProductCatalog KOT guard", () => {
  it("shows batch products for allocation and hides serial/imei products", () => {
    render(<ProductCatalog products={products} categoryId="all" onAddItem={() => {}} showImages={false} />);
    expect(screen.queryByText("Plain Tea")).not.toBeNull();
    expect(screen.queryByText("Legacy Coffee")).not.toBeNull();
    expect(screen.queryByText("Batch Milk")).not.toBeNull();
    expect(screen.queryByText("Serial Phone")).toBeNull();
    expect(screen.queryByText("Imei Phone")).toBeNull();
  });
});
