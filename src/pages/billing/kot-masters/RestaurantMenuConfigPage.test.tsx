// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import RestaurantMenuConfigPage from "./RestaurantMenuConfigPage";
import * as productService from "../../../services/creations/productService";
import * as categoryService from "../../../services/creations/categoryService";
import * as bundleService from "../../../services/inventory/bundleService";
import * as restaurantMenuService from "../../../services/billing/restaurantMenuService";
import toast from "react-hot-toast";

vi.mock("../../../components/layout/Layout", () => ({
  default: ({ children }: any) => <div data-testid="app-layout">{children}</div>,
}));

vi.mock("react-hot-toast", () => ({
  default: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
  }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const mockProducts = [
  { id: 1, name: "Chicken Biryani", product_code: "CB01", category_id: 10, price: 180, is_active: true },
  { id: 2, name: "Butter Naan", product_code: "BN02", category_id: 10, price: 30, is_active: true },
  { id: 3, name: "Fresh Lime Soda", product_code: "LS03", category_id: 20, price: 40, is_active: true },
  { id: 4, name: "Car Battery 12V", product_code: "CB12", category_id: 99, price: 4500, is_active: true },
];

const mockCategories = [
  { id: 10, name: "Food" },
  { id: 20, name: "Beverages" },
  { id: 99, name: "Automotive" },
];

const mockSections: restaurantMenuService.MenuSection[] = [
  {
    id: 1,
    section_name: "Hot Meals",
    display_order: 1,
    is_active: true,
    items_count: 2,
    product_ids: [1, 2],
  },
  {
    id: 2,
    section_name: "Cold Drinks",
    display_order: 2,
    is_active: true,
    items_count: 1,
    product_ids: [3],
  },
];

const mockSection1Items: restaurantMenuService.MenuSectionItem[] = [
  {
    id: 101,
    section_id: 1,
    product_id: 1,
    display_order: 1,
    name: "Chicken Biryani",
    product_code: "CB01",
    category_id: 10,
    category_name: "Food",
    price: 180,
    is_active: true,
  },
  {
    id: 102,
    section_id: 1,
    product_id: 2,
    display_order: 2,
    name: "Butter Naan",
    product_code: "BN02",
    category_id: 10,
    category_name: "Food",
    price: 30,
    is_active: true,
  },
];

const mockPopularItems = [
  { product_id: 1, name: "Chicken Biryani", price: 180, units_sold: 45, is_bundle: false },
];

const mockCombos = [
  { id: 501, name: "Biryani Combo Meal", price: 220, is_active: true, items: [] },
];

function setupMocks(
  config = { enabled: false, product_ids: [1, 2, 3] },
  sections = mockSections,
  sectionItems = mockSection1Items,
  favorites = [1],
  popular = mockPopularItems,
  combos = mockCombos
) {
  vi.spyOn(productService, "getProducts").mockResolvedValue({
    data: { data: mockProducts },
  } as any);
  vi.spyOn(categoryService, "getCategories").mockResolvedValue({
    data: { data: mockCategories },
  } as any);
  vi.spyOn(bundleService, "getAllBundles").mockResolvedValue({
    data: { data: combos },
  } as any);
  vi.spyOn(restaurantMenuService, "getRestaurantMenuConfig").mockResolvedValue({
    data: { data: config },
  } as any);
  vi.spyOn(restaurantMenuService, "updateRestaurantMenuConfig").mockResolvedValue({
    data: { success: true },
  } as any);
  vi.spyOn(restaurantMenuService, "getMenuSections").mockResolvedValue({
    data: { data: sections },
  } as any);
  vi.spyOn(restaurantMenuService, "getMenuSectionItems").mockResolvedValue({
    data: { data: sectionItems },
  } as any);
  vi.spyOn(restaurantMenuService, "createMenuSection").mockImplementation(async (payload) => ({
    data: {
      success: true,
      data: {
        id: 99,
        section_name: payload.section_name,
        display_order: payload.display_order ?? 1,
        is_active: payload.is_active ?? true,
        items_count: 0,
        product_ids: [],
      },
    },
  } as any));
  vi.spyOn(restaurantMenuService, "updateMenuSection").mockImplementation(async (id, payload) => ({
    data: {
      success: true,
      data: {
        id,
        section_name: payload.section_name ?? "Updated",
        display_order: payload.display_order ?? 1,
        is_active: payload.is_active ?? true,
        items_count: 2,
        product_ids: [1, 2],
      },
    },
  } as any));
  vi.spyOn(restaurantMenuService, "deleteMenuSection").mockResolvedValue({
    data: { success: true },
  } as any);
  vi.spyOn(restaurantMenuService, "reorderMenuSections").mockResolvedValue({
    data: { success: true },
  } as any);
  vi.spyOn(restaurantMenuService, "removeProductFromMenuSection").mockResolvedValue({
    data: { success: true },
  } as any);
  vi.spyOn(restaurantMenuService, "addProductsToMenuSection").mockResolvedValue({
    data: {
      success: true,
      data: [
        ...mockSection1Items,
        {
          id: 103,
          section_id: 1,
          product_id: 3,
          display_order: 3,
          name: "Fresh Lime Soda",
          product_code: "LS03",
          category_id: 20,
          category_name: "Beverages",
          price: 40,
          is_active: true,
        },
      ],
    },
  } as any);
  vi.spyOn(restaurantMenuService, "reorderMenuSectionProducts").mockResolvedValue({
    data: { success: true },
  } as any);
  vi.spyOn(restaurantMenuService, "getRestaurantFavorites").mockResolvedValue({
    data: { data: favorites },
  } as any);
  vi.spyOn(restaurantMenuService, "addRestaurantFavorite").mockResolvedValue({
    data: { success: true, data: { product_id: 2 } },
  } as any);
  vi.spyOn(restaurantMenuService, "removeRestaurantFavorite").mockResolvedValue({
    data: { success: true },
  } as any);
  vi.spyOn(restaurantMenuService, "getRestaurantPopular").mockResolvedValue({
    data: { data: popular },
  } as any);
}

describe("RestaurantMenuConfigPage — Restaurant POS Menu Manager", () => {
  it("renders Built-In Sections (All Items, Favorites, Popular, Combos) and Custom Sections", async () => {
    setupMocks();

    render(
      <BrowserRouter>
        <RestaurantMenuConfigPage />
      </BrowserRouter>
    );

    // Wait for header and initial data
    await waitFor(() => {
      expect(screen.getByText(/Restaurant Menu Manager/i)).not.toBeNull();
    });

    // Verify Left Pane: Built-In Sections
    expect(screen.getByText("Built-In Sections")).not.toBeNull();
    expect(screen.getByRole("button", { name: /All Items/i })).not.toBeNull();
    expect(screen.getByRole("button", { name: /Favorites/i })).not.toBeNull();
    expect(screen.getByRole("button", { name: /Popular/i })).not.toBeNull();
    expect(screen.getByRole("button", { name: /Combos/i })).not.toBeNull();

    // Verify Left Pane: Custom Sections
    expect(screen.getByText(/Custom Sections \(2\)/i)).not.toBeNull();
    expect(screen.getByText("Hot Meals")).not.toBeNull();
    expect(screen.getByText("Cold Drinks")).not.toBeNull();
    expect(screen.getByText(/2 items/i)).not.toBeNull();
    expect(screen.getByText(/1 item/i)).not.toBeNull();

    // Default view: All Items table
    expect(screen.getByText("Chicken Biryani")).not.toBeNull();
    expect(screen.getByText("Butter Naan")).not.toBeNull();
    expect(screen.getByText("Car Battery 12V")).not.toBeNull();
  });

  it("selects a custom section to view and manage its products", async () => {
    setupMocks();

    render(
      <BrowserRouter>
        <RestaurantMenuConfigPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Hot Meals")).not.toBeNull();
    });

    // Click Hot Meals section in custom sections list
    fireEvent.click(screen.getByText("Hot Meals"));

    // Verify section items loaded
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Hot Meals" })).not.toBeNull();
      expect(screen.getByText("Chicken Biryani")).not.toBeNull();
      expect(screen.getByText("Butter Naan")).not.toBeNull();
    });
    expect(screen.getByText("₹180.00")).not.toBeNull();
    expect(screen.getByText("₹30.00")).not.toBeNull();
  });

  it("creates a new custom menu section", async () => {
    setupMocks();

    render(
      <BrowserRouter>
        <RestaurantMenuConfigPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Hot Meals")).not.toBeNull();
    });

    // Click "New Section"
    const newSectionBtn = screen.getByRole("button", { name: /New Section/i });
    fireEvent.click(newSectionBtn);

    // Modal opens
    expect(screen.getByText("Create Menu Section")).not.toBeNull();

    const nameInput = screen.getByPlaceholderText(/e.g. Fast Food, Beverages/i);
    fireEvent.change(nameInput, { target: { value: "Desserts & Sweets" } });

    // Submit form
    const createBtn = screen.getByRole("button", { name: /^Create Section$/i });
    fireEvent.click(createBtn);

    await waitFor(() => {
      expect(restaurantMenuService.createMenuSection).toHaveBeenCalledWith(
        expect.objectContaining({
          section_name: "Desserts & Sweets",
        })
      );
    });
  });

  it("toggles section visibility (active/inactive)", async () => {
    setupMocks();

    render(
      <BrowserRouter>
        <RestaurantMenuConfigPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Hot Meals")).not.toBeNull();
    });

    // Find active button for Hot Meals
    const activeButtons = screen.getAllByRole("button", { name: /Active/i });
    expect(activeButtons.length).toBeGreaterThan(0);

    fireEvent.click(activeButtons[0]);

    await waitFor(() => {
      expect(restaurantMenuService.updateMenuSection).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ is_active: false })
      );
    });
  });

  it("removes a product from a custom section", async () => {
    setupMocks();

    render(
      <BrowserRouter>
        <RestaurantMenuConfigPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Hot Meals")).not.toBeNull();
    });

    // Select Hot Meals
    fireEvent.click(screen.getByText("Hot Meals"));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Hot Meals" })).not.toBeNull();
    });

    // Remove button for products in custom section
    const removeButtons = screen.getAllByTitle("Remove from section");
    expect(removeButtons.length).toBe(2);

    fireEvent.click(removeButtons[0]);

    await waitFor(() => {
      expect(restaurantMenuService.removeProductFromMenuSection).toHaveBeenCalledWith(1, 1);
    });
  });

  it("adds products to section via product picker modal", async () => {
    setupMocks();

    render(
      <BrowserRouter>
        <RestaurantMenuConfigPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Hot Meals")).not.toBeNull();
    });

    // Select Hot Meals
    fireEvent.click(screen.getByText("Hot Meals"));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Hot Meals" })).not.toBeNull();
    });

    // Open Add Products modal
    const addProductsBtn = screen.getByRole("button", { name: /Add Products/i });
    fireEvent.click(addProductsBtn);

    // Modal opens
    expect(screen.getByText(/Add Products to "Hot Meals"/i)).not.toBeNull();

    // Already added items are marked
    expect(screen.getAllByText("Already Added").length).toBe(2);

    // Fresh Lime Soda is available to add
    expect(screen.getByText("Fresh Lime Soda")).not.toBeNull();

    // Click Fresh Lime Soda to select
    const limeRow = screen.getByText("Fresh Lime Soda").closest("div[class*='cursor-pointer']");
    fireEvent.click(limeRow!);

    // Click "Add Selected (1)"
    const addSelectedBtn = screen.getByRole("button", { name: /Add Selected \(1\)/i });
    fireEvent.click(addSelectedBtn);

    await waitFor(() => {
      expect(restaurantMenuService.addProductsToMenuSection).toHaveBeenCalledWith(1, [3]);
    });
  });

  it("manages Favorites: view, remove, and add products to favorites", async () => {
    setupMocks();

    render(
      <BrowserRouter>
        <RestaurantMenuConfigPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Built-In Sections")).not.toBeNull();
    });

    // Click Favorites built-in section
    fireEvent.click(screen.getByRole("button", { name: /Favorites/i }));

    // Verifies Favorites header and existing favorite item
    await waitFor(() => {
      expect(screen.getByText("Favorites Management")).not.toBeNull();
      expect(screen.getByText("Chicken Biryani")).not.toBeNull();
    });

    // Remove favorite
    const removeFavBtn = screen.getByTitle("Remove from favorites");
    fireEvent.click(removeFavBtn);

    await waitFor(() => {
      expect(restaurantMenuService.removeRestaurantFavorite).toHaveBeenCalledWith(1);
    });

    // Open Add to Favorites modal
    const addFavBtn = screen.getByRole("button", { name: /Add to Favorites/i });
    fireEvent.click(addFavBtn);

    expect(screen.getByText(/Add Products to "Favorites"/i)).not.toBeNull();

    // Click Butter Naan to select
    const naanRow = screen.getByText("Butter Naan").closest("div[class*='cursor-pointer']");
    fireEvent.click(naanRow!);

    // Add selected
    const addSelectedBtn = screen.getByRole("button", { name: /Add Selected \(1\)/i });
    fireEvent.click(addSelectedBtn);

    await waitFor(() => {
      expect(restaurantMenuService.addRestaurantFavorite).toHaveBeenCalledWith(2);
    });
  });

  it("displays Popular Items automatically calculated ranking", async () => {
    setupMocks();

    render(
      <BrowserRouter>
        <RestaurantMenuConfigPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Built-In Sections")).not.toBeNull();
    });

    // Click Popular built-in section
    fireEvent.click(screen.getByRole("button", { name: /Popular/i }));

    await waitFor(() => {
      expect(screen.getByText("Popular Items")).not.toBeNull();
      expect(screen.getByText("Chicken Biryani")).not.toBeNull();
      expect(screen.getByText("45 sold")).not.toBeNull();
    });
  });

  it("displays Combos and navigates to Combo Builder", async () => {
    setupMocks();

    render(
      <BrowserRouter>
        <RestaurantMenuConfigPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Built-In Sections")).not.toBeNull();
    });

    // Click Combos built-in section
    fireEvent.click(screen.getByRole("button", { name: /Combos/i }));

    await waitFor(() => {
      expect(screen.getByText("Restaurant Combos")).not.toBeNull();
      expect(screen.getByText("Biryani Combo Meal")).not.toBeNull();
      expect(screen.getByRole("button", { name: /Open Combo Builder/i })).not.toBeNull();
    });
  });

  it("warns when curated menu is activated with 0 items", async () => {
    setupMocks({ enabled: false, product_ids: [] });

    render(
      <BrowserRouter>
        <RestaurantMenuConfigPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Curate Restaurant Menu:/i)).not.toBeNull();
    });

    // Toggle Curation ON
    const switchBtn = screen.getByRole("switch");
    fireEvent.click(switchBtn);

    // Warning banner appears
    expect(screen.getByText(/Empty Menu Protection Warning/i)).not.toBeNull();

    // Click Save Curation Mode
    const saveCurationBtn = screen.getByRole("button", { name: /Save Curation Mode/i });
    fireEvent.click(saveCurationBtn);

    // Should NOT call updateRestaurantMenuConfig
    expect(restaurantMenuService.updateRestaurantMenuConfig).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(
      expect.stringContaining("Cannot activate curated menu with 0 items selected")
    );
  });
});
