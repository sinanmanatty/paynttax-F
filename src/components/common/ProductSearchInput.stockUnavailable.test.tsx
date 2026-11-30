import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("../../services/inventory/productService", () => ({
  getAllProducts: () => Promise.resolve({ data: { data: [
    { id: 1, name: "Rice", item_type: "product", stock_qty: 40, stock_unit: "Kg" },
  ] } }),
}));

import ProductSearchInput from "./ProductSearchInput";

afterEach(cleanup);

async function openDropdown() {
  const input = screen.getByRole("textbox");
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: "Ric" } });
  await screen.findByText("Rice");
}

describe("ProductSearchInput location stock", () => {
  it("shows 'Unavailable', not the company-wide figure, when location stock failed to load", async () => {
    render(<ProductSearchInput onSelect={() => {}} locationStock={{}} stockUnavailable />);
    await openDropdown();
    expect(document.body.textContent).toContain("Stock : Unavailable");
    expect(document.body.textContent).not.toContain("40 Kg");
  });
  it("shows the location figure when it loaded", async () => {
    render(<ProductSearchInput onSelect={() => {}} locationStock={{ 1: { qty: 7, unit: "Kg" } }} />);
    await openDropdown();
    expect(document.body.textContent).toContain("7 Kg");
    expect(document.body.textContent).not.toContain("Unavailable");
  });
});
