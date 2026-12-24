// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const api = vi.hoisted(() => ({ createProduct: vi.fn(), getAllTaxes: vi.fn(), getItemAddons: vi.fn() }));
vi.mock("../../../services/creations/productService", () => ({ createProduct: api.createProduct }));
vi.mock("../../../services/creations/taxService", () => ({ getAllTaxes: api.getAllTaxes }));
vi.mock("../../../services/billing/restaurantMenuService", () => ({ getItemAddons: api.getItemAddons, saveItemAddons: vi.fn() }));
vi.mock("react-hot-toast", () => ({ default: { success: vi.fn(), error: vi.fn() } }));

import ItemAddonsPanel from "./ItemAddonsPanel";

afterEach(cleanup);

it("a new add-on is cooked and taxed like its dish, so the order can be sent and the tax reaches the right ledgers", async () => {
  api.getItemAddons.mockResolvedValue({ data: { data: [] } });
  api.getAllTaxes.mockResolvedValue({ data: { data: [{ id: 7, tax_name: "GST 5%", sales_rate: 5 }] } });
  api.createProduct.mockResolvedValue({ data: { data: { id: 90, name: "Extra Cheese" } } });
  const onProductCreated = vi.fn();
  render(<ItemAddonsPanel onProductCreated={onProductCreated}
    products={[{ id: 1, name: "Burger", price: 105, kitchen_id: 4, default_sales_tax_id: 7 }]} />);
  fireEvent.click(screen.getByText("Burger"));
  fireEvent.click(await screen.findByRole("button", { name: /New Add-on/ }));
  fireEvent.change(screen.getByPlaceholderText(/Extra Cheese, Salad/), { target: { value: "Extra Cheese" } });
  fireEvent.change(screen.getByPlaceholderText("e.g. 30"), { target: { value: "30" } });
  await waitFor(() => expect(screen.getByText(/31\.50/)).toBeTruthy());
  fireEvent.click(screen.getByRole("button", { name: /Create & Link/ }));
  await waitFor(() => expect(onProductCreated).toHaveBeenCalled());
  expect(api.createProduct.mock.calls[0][0]).toMatchObject({
    name: "Extra Cheese", selling_price_exc_tax: 30, selling_price_inc_tax: 31.5, sale_tax_percent: 5,
    default_sales_tax_id: 7, requires_kitchen: true, kitchen_id: 4,
  });
});
