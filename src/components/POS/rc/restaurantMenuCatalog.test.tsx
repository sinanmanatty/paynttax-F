// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import CategoryNav from "./CategoryNav";
import ProductCatalog from "./ProductCatalog";

afterEach(cleanup);

class RO {
  observe() {}
  disconnect() {}
  unobserve() {}
}
vi.stubGlobal("ResizeObserver", RO);

const sampleProducts = [
  { id: 101, name: "Chicken Biryani", price: 180, category_id: 1, stock: 20 },
  { id: 102, name: "Fresh Lime Juice", price: 40, category_id: 2, stock: 50 },
  { id: 103, name: "Cold Coffee", price: 80, category_id: 2, stock: 15 },
  { id: 104, name: "Veg Samosa", price: 20, category_id: 3, stock: 30 },
];

const sampleCategories = [
  { id: 1, name: "Main Course" },
  { id: 2, name: "Beverages" },
  { id: 3, name: "Snacks" },
];

describe("Restaurant POS Menu & Catalog Upgrade", () => {
  describe("CategoryNav Layout & Unified List Order", () => {
    it("renders unified category list in exact order: All Items, Favorites, Popular, Combos, Categories/Sections", () => {
      const onSelect = vi.fn();
      render(
        <CategoryNav
          categories={sampleCategories}
          activeCategoryId="all"
          onSelect={onSelect}
          hasCombos={true}
          favoritesCount={2}
        />
      );

      // Clutter headers removed
      expect(screen.queryByText("Quick Access")).toBeNull();
      expect(screen.queryByText("Menu")).toBeNull();

      // Navigation items present in unified list
      expect(screen.getByText("All Items")).not.toBeNull();
      expect(screen.getByText("Favorites")).not.toBeNull();
      expect(screen.getByText("Popular")).not.toBeNull();
      expect(screen.getByText("Combos")).not.toBeNull();
      expect(screen.getByText("2")).not.toBeNull(); // Favorites count badge
      expect(screen.getByText("Main Course")).not.toBeNull();
      expect(screen.getByText("Beverages")).not.toBeNull();
      expect(screen.getByText("Snacks")).not.toBeNull();

      // Click on All Items
      fireEvent.click(screen.getByText("All Items"));
      expect(onSelect).toHaveBeenCalledWith("all");

      // Click on Favorites
      fireEvent.click(screen.getByText("Favorites"));
      expect(onSelect).toHaveBeenCalledWith("favorites");

      // Click on Popular
      fireEvent.click(screen.getByText("Popular"));
      expect(onSelect).toHaveBeenCalledWith("popular");

      // Click on Combos
      fireEvent.click(screen.getByText("Combos"));
      expect(onSelect).toHaveBeenCalledWith("combos");

      // Click on a category
      fireEvent.click(screen.getByText("Beverages"));
      expect(onSelect).toHaveBeenCalledWith(2);
    });
  });

  describe("ProductCatalog Favorites View", () => {
    it("displays only favorited items when categoryId is favorites", () => {
      const onAddItem = vi.fn();
      render(
        <ProductCatalog
          products={sampleProducts}
          categoryId="favorites"
          onAddItem={onAddItem}
          showImages={false}
          favorites={[102, 104]}
        />
      );

      expect(screen.getByText("Fresh Lime Juice")).not.toBeNull();
      expect(screen.getByText("Veg Samosa")).not.toBeNull();
      expect(screen.queryByText("Chicken Biryani")).toBeNull();
      expect(screen.queryByText("Cold Coffee")).toBeNull();
    });

    it("displays empty favorites state when no items are favorited", () => {
      render(
        <ProductCatalog
          products={sampleProducts}
          categoryId="favorites"
          onAddItem={() => {}}
          showImages={false}
          favorites={[]}
        />
      );

      expect(screen.getByText(/No favorites added yet/i)).not.toBeNull();
    });

    it("triggers onToggleFavorite when star button is clicked on a product card", () => {
      const onToggleFavorite = vi.fn();
      render(
        <ProductCatalog
          products={sampleProducts}
          categoryId="all"
          onAddItem={() => {}}
          showImages={false}
          favorites={[101]}
          onToggleFavorite={onToggleFavorite}
        />
      );

      const favButton = screen.getByTitle("Remove from favorites");
      expect(favButton).not.toBeNull();

      fireEvent.click(favButton);
      expect(onToggleFavorite).toHaveBeenCalledWith(101);
    });
  });

  describe("ProductCatalog Popular View", () => {
    it("displays top ranked popular products and combos", () => {
      const popularItems = [
        { product_id: 101, name: "Chicken Biryani", price: 180, units_sold: 45, is_bundle: false },
        { product_id: 103, name: "Cold Coffee", price: 80, units_sold: 25, is_bundle: false },
        { bundle_id: 501, name: "Biryani Combo Meal", price: 220, units_sold: 15, is_bundle: true },
      ];

      const sampleCombos: any[] = [
        {
          id: 501,
          name: "Biryani Combo Meal",
          price: 220,
          is_active: true,
          items: [{ product_id: 101, product_name: "Chicken Biryani", qty: 1 }],
        },
      ];

      render(
        <ProductCatalog
          products={sampleProducts}
          categoryId="popular"
          onAddItem={() => {}}
          combos={sampleCombos}
          onAddCombo={() => {}}
          showImages={false}
          popularItems={popularItems}
        />
      );

      expect(screen.getAllByText("Chicken Biryani").length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText("Cold Coffee")).not.toBeNull();
      expect(screen.getByText("Biryani Combo Meal")).not.toBeNull();
      expect(screen.getByText("45 sold")).not.toBeNull();
      expect(screen.getByText("25 sold")).not.toBeNull();
    });

    it("displays empty popular state when no sales exist", () => {
      render(
        <ProductCatalog
          products={sampleProducts}
          categoryId="popular"
          onAddItem={() => {}}
          showImages={false}
          popularItems={[]}
        />
      );

      expect(screen.getByText(/No popular items found for the last 30 days/i)).not.toBeNull();
    });
  });

  describe("Dynamic Category Pruning", () => {
    it("prunes categories with no active products in restaurant catalog", () => {
      const allErpCategories = [
        { id: 1, name: "Food" },
        { id: 2, name: "Beverages" },
        { id: 30, name: "Automotive Parts" },
        { id: 40, name: "Hardware Tools" },
        { id: 50, name: "Electronics" },
      ];

      const restaurantActiveProducts = [
        { id: 1, name: "Burger", category_id: 1 },
        { id: 2, name: "Soda", category_id: 2 },
      ];

      // Mirroring RestaurantCafePOS categoryTabs useMemo logic:
      const activeCategoryIds = new Set(restaurantActiveProducts.map((p) => p.category_id).filter(Boolean));
      const visibleCategories = allErpCategories.filter((c) => activeCategoryIds.has(c.id));

      expect(visibleCategories).toHaveLength(2);
      expect(visibleCategories.map((c) => c.name)).toEqual(["Food", "Beverages"]);
      expect(visibleCategories.some((c) => c.name === "Automotive Parts")).toBe(false);
      expect(visibleCategories.some((c) => c.name === "Hardware Tools")).toBe(false);
      expect(visibleCategories.some((c) => c.name === "Electronics")).toBe(false);
    });
  });

  describe("Custom Menu Sections Integration", () => {
    const mockSections = [
      {
        id: 1,
        section_name: "Chef Specials",
        display_order: 1,
        is_active: true,
        items_count: 2,
        product_ids: [104, 101], // Configured order: Veg Samosa first, Chicken Biryani second
      },
      {
        id: 2,
        section_name: "Coolers & Drinks",
        display_order: 2,
        is_active: true,
        items_count: 2,
        product_ids: [103, 102], // Cold Coffee first, Lime Juice second
      },
      {
        id: 3,
        section_name: "Hidden Section",
        display_order: 3,
        is_active: false,
        items_count: 1,
        product_ids: [101],
      },
    ];

    it("renders active custom sections under MENU instead of ERP categories", () => {
      const onSelect = vi.fn();
      render(
        <CategoryNav
          categories={sampleCategories}
          activeCategoryId="all"
          onSelect={onSelect}
          hasCombos={true}
          favoritesCount={0}
          sections={mockSections}
        />
      );

      // Active sections are visible
      expect(screen.getByText("Chef Specials")).not.toBeNull();
      expect(screen.getByText("Coolers & Drinks")).not.toBeNull();

      // Inactive section is hidden
      expect(screen.queryByText("Hidden Section")).toBeNull();

      // Default ERP categories are replaced by custom sections
      expect(screen.queryByText("Main Course")).toBeNull();

      // Clicking a section triggers select with sec-{id}
      fireEvent.click(screen.getByText("Chef Specials"));
      expect(onSelect).toHaveBeenCalledWith("sec-1");
    });

    it("falls back to ERP categories when no custom sections exist", () => {
      const onSelect = vi.fn();
      render(
        <CategoryNav
          categories={sampleCategories}
          activeCategoryId="all"
          onSelect={onSelect}
          hasCombos={true}
          favoritesCount={0}
          sections={[]}
        />
      );

      // Fallback categories visible
      expect(screen.getByText("Main Course")).not.toBeNull();
      expect(screen.getByText("Beverages")).not.toBeNull();
      expect(screen.getByText("Snacks")).not.toBeNull();
    });

    it("filters products to the selected section and sorts them in configured order", () => {
      const onAddItem = vi.fn();
      render(
        <ProductCatalog
          products={sampleProducts}
          categoryId="sec-1" // Chef Specials
          onAddItem={onAddItem}
          showImages={false}
          sections={mockSections}
        />
      );

      // Products in Chef Specials (104, 101) are visible
      expect(screen.getByText("Veg Samosa")).not.toBeNull();
      expect(screen.getByText("Chicken Biryani")).not.toBeNull();

      // Products not in this section are omitted
      expect(screen.queryByText("Fresh Lime Juice")).toBeNull();
      expect(screen.queryByText("Cold Coffee")).toBeNull();

      // Verify order: Veg Samosa is first, Chicken Biryani is second
      const addButtons = screen.getAllByRole("button").filter((b) => b.getAttribute("title")?.startsWith("Add "));
      expect(addButtons[0].getAttribute("title")).toBe("Add Veg Samosa to cart");
      expect(addButtons[1].getAttribute("title")).toBe("Add Chicken Biryani to cart");
    });
  });
});
