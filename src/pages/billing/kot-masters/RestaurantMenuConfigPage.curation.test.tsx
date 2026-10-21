// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import RestaurantMenuConfigPage from "./RestaurantMenuConfigPage";
import * as productService from "../../../services/creations/productService";
import * as categoryService from "../../../services/creations/categoryService";
import * as bundleService from "../../../services/inventory/bundleService";
import * as svc from "../../../services/billing/restaurantMenuService";

vi.mock("../../../components/layout/Layout", () => ({
  default: ({ children }: any) => <div data-testid="app-layout">{children}</div>,
}));

vi.mock("react-hot-toast", () => ({
  default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const products = [
  { id: 1, name: "Chicken Biryani", product_code: "CB01", category_id: 10, price: 180, is_active: true },
  { id: 2, name: "Butter Naan", product_code: "BN02", category_id: 10, price: 30, is_active: true },
  { id: 3, name: "Fresh Lime Soda", product_code: "LS03", category_id: 20, price: 40, is_active: true },
  { id: 4, name: "Car Battery 12V", product_code: "CB12", category_id: 99, price: 4500, is_active: true },
];
const categories = [
  { id: 10, name: "Food" },
  { id: 20, name: "Beverages" },
  { id: 99, name: "Automotive" },
];

function setup(config: { enabled: boolean; product_ids: number[] }) {
  vi.spyOn(productService, "getProducts").mockResolvedValue({ data: { data: products } } as any);
  vi.spyOn(categoryService, "getCategories").mockResolvedValue({ data: { data: categories } } as any);
  vi.spyOn(bundleService, "getAllBundles").mockResolvedValue({ data: { data: [] } } as any);
  vi.spyOn(svc, "getRestaurantMenuConfig").mockResolvedValue({ data: { data: config } } as any);
  const update = vi.spyOn(svc, "updateRestaurantMenuConfig").mockResolvedValue({ data: { success: true } } as any);
  vi.spyOn(svc, "getMenuSections").mockResolvedValue({ data: { data: [] } } as any);
  vi.spyOn(svc, "getMenuSectionItems").mockResolvedValue({ data: { data: [] } } as any);
  for (const fn of ["getFavorites", "getPopularItems", "getRestaurantFavorites", "getRestaurantPopular"]) {
    if ((svc as any)[fn]) vi.spyOn(svc as any, fn).mockResolvedValue({ data: { data: [] } });
  }
  return update;
}

async function open() {
  render(
    <BrowserRouter>
      <RestaurantMenuConfigPage />
    </BrowserRouter>
  );
  await waitFor(() => expect(screen.getAllByText(/Restaurant Menu Manager/i).length).toBeGreaterThan(0));
  await waitFor(() => expect(screen.getByLabelText("On restaurant menu: Butter Naan")).toBeTruthy());
}

const box = (name: string) => screen.getByLabelText(`On restaurant menu: ${name}`) as HTMLInputElement;

describe("Restaurant Menu Manager — curation selection", () => {
  it("1. On menu checkbox reflects whitelist and toggles", async () => {
    setup({ enabled: true, product_ids: [1] });
    await open();
    expect(box("Chicken Biryani").checked).toBe(true);
    expect(box("Butter Naan").checked).toBe(false);
    fireEvent.click(box("Butter Naan"));
    expect(box("Butter Naan").checked).toBe(true);
    fireEvent.click(box("Chicken Biryani"));
    expect(box("Chicken Biryani").checked).toBe(false);
    expect(screen.getByText("1 on menu")).toBeTruthy();
  });

  it("2. Add shown / Remove shown act only on the filtered rows", async () => {
    setup({ enabled: true, product_ids: [] });
    await open();
    fireEvent.change(screen.getByPlaceholderText("Search products..."), { target: { value: "naan" } });
    expect(screen.queryByLabelText("On restaurant menu: Chicken Biryani")).toBeNull();
    fireEvent.click(screen.getByText("Add shown"));
    fireEvent.change(screen.getByPlaceholderText("Search products..."), { target: { value: "" } });
    expect(box("Butter Naan").checked).toBe(true);
    expect(box("Chicken Biryani").checked).toBe(false);
    expect(box("Car Battery 12V").checked).toBe(false);

    fireEvent.click(screen.getByText("Add shown")); // all four
    expect(screen.getByText("4 on menu")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("Search products..."), { target: { value: "naan" } });
    fireEvent.click(screen.getByText("Remove shown"));
    fireEvent.change(screen.getByPlaceholderText("Search products..."), { target: { value: "" } });
    expect(box("Butter Naan").checked).toBe(false);
    expect(box("Chicken Biryani").checked).toBe(true);
    expect(screen.getByText("3 on menu")).toBeTruthy();
  });

  it("3. search and category filters narrow rows (and Add shown respects them)", async () => {
    setup({ enabled: true, product_ids: [] });
    await open();
    fireEvent.change(screen.getByPlaceholderText("Search products..."), { target: { value: "lime" } });
    expect(screen.getByText("1 of 4")).toBeTruthy();
    expect(screen.queryByLabelText("On restaurant menu: Butter Naan")).toBeNull();
    fireEvent.change(screen.getByPlaceholderText("Search products..."), { target: { value: "" } });

    const catSelect = screen.getByDisplayValue("All Categories");
    fireEvent.change(catSelect, { target: { value: "10" } });
    expect(screen.getByText("2 of 4")).toBeTruthy();
    expect(screen.queryByLabelText("On restaurant menu: Car Battery 12V")).toBeNull();
    fireEvent.click(screen.getByText("Add shown"));
    fireEvent.change(catSelect, { target: { value: "all" } });
    expect(box("Chicken Biryani").checked).toBe(true);
    expect(box("Butter Naan").checked).toBe(true);
    expect(box("Fresh Lime Soda").checked).toBe(false);
    expect(box("Car Battery 12V").checked).toBe(false);
  });

  it("4. Save Curation Mode sends enabled + exactly the ticked product ids", async () => {
    const update = setup({ enabled: true, product_ids: [1] });
    await open();
    fireEvent.click(box("Fresh Lime Soda"));
    fireEvent.click(box("Chicken Biryani"));
    fireEvent.click(screen.getByText("Save Curation Mode"));
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    const payload = update.mock.calls[0][0] as any;
    expect(payload.enabled).toBe(true);
    expect([...payload.product_ids].sort()).toEqual([3]);
  });

  it("4b. curation OFF save keeps selection but enabled=false", async () => {
    const update = setup({ enabled: false, product_ids: [1, 2] });
    await open();
    fireEvent.click(screen.getByText("Save Curation Mode"));
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    const payload = update.mock.calls[0][0] as any;
    expect(payload.enabled).toBe(false);
    expect([...payload.product_ids].sort()).toEqual([1, 2]);
  });

  it("8. renders inside shared app Layout with breadcrumb and KOT tabs, once", async () => {
    setup({ enabled: false, product_ids: [] });
    await open();
    expect(screen.getAllByTestId("app-layout")).toHaveLength(1);
    expect(screen.getByText("Restaurant Menu")).toBeTruthy();
  });
});
