import { useEffect, useMemo } from "react";
import { COMBOS_CATEGORY_KEY, searchActiveBundles } from "../../../services/inventory/bundleCatalog";
import type { Bundle } from "../../../services/inventory/bundleService";
import { posStockFor } from "../posCheckoutGuards";
import {
  getCategoryId,
  getCategoryName,
  isRawMaterial,
  isSameCategory,
  normalizeProduct,
  normalizeText,
} from "./posHelpers";

type CatalogInput = {
  products: any[];
  masterCategories: any[];
  bundles: Bundle[];
  stockByProductId: Map<number, number> | null;
  canUseSerializedInventory: boolean;
  search: string;
  selectedCategory: string;
  setSelectedCategory: (category: string) => void;
};

/**
 * What the POS grid shows: sellable products (no raw materials, serial/IMEI
 * only where allowed) with category and stock filled in, narrowed by the
 * search box and the chosen category, plus the category list with counts.
 */
export function usePosCatalog({
  products,
  masterCategories,
  bundles,
  stockByProductId,
  canUseSerializedInventory,
  search,
  selectedCategory,
  setSelectedCategory,
}: CatalogInput) {
  const categoryNameById = useMemo(() => {
    const map = new Map<string, string>();

    masterCategories.forEach((category: any) => {
      const id = category?.id ?? category?.category_id;
      const name = getCategoryName(category);

      if (id !== null && id !== undefined && name) {
        map.set(String(id), name);
      }
    });

    return map;
  }, [masterCategories]);

  const productsForPos = useMemo(() => {
    return products
      .filter((product: any) => !isRawMaterial(product))
      .filter(
        (product: any) =>
          canUseSerializedInventory ||
          !["serial", "imei"].includes(
            String(product.tracking_mode || "quantity").toLowerCase(),
          ),
      )
      .map((product: any) => {
        const normalizedProduct = normalizeProduct(product);
        const categoryId = getCategoryId(normalizedProduct);

        const categoryFromId =
          categoryId !== null && categoryId !== undefined
            ? categoryNameById.get(String(categoryId))
            : "";

        return {
          ...normalizedProduct,
          category: categoryFromId || normalizedProduct.category || "General",
          stock: posStockFor(stockByProductId, normalizedProduct.id),
        };
      });
  }, [products, categoryNameById, stockByProductId, canUseSerializedInventory]);

  const searchedProducts = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return productsForPos;

    return productsForPos.filter((product: any) => {
      const name = String(product.name || product.product_name || "");
      const code = String(product.product_code || "");
      const category = String(product.category || "");

      return [name, code, category].some((value) =>
        value.toLowerCase().includes(term),
      );
    });
  }, [productsForPos, search]);

  const searchedBundles = useMemo(() => searchActiveBundles(bundles, search), [bundles, search]);
  const visibleBundles = !selectedCategory || selectedCategory === COMBOS_CATEGORY_KEY ? searchedBundles : [];

  const categoryOptions = useMemo(() => {
    const countMap = new Map<string, number>();
    const labelMap = new Map<string, string>();

    searchedProducts.forEach((product: any) => {
      const categoryName = product.category || "General";
      const key = normalizeText(categoryName);

      countMap.set(key, (countMap.get(key) || 0) + 1);
      labelMap.set(key, categoryName);
    });

    masterCategories.forEach((category: any) => {
      const categoryName = getCategoryName(category);

      if (!categoryName) return;

      const key = normalizeText(categoryName);

      if (!labelMap.has(key)) {
        labelMap.set(key, categoryName);
      }

      if (!countMap.has(key)) {
        countMap.set(key, 0);
      }
    });

    const categories = Array.from(labelMap.entries())
      .map(([key, name]) => ({
        key: name,
        name,
        count: countMap.get(key) || 0,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    return [{ key: COMBOS_CATEGORY_KEY, name: "Combos", count: searchedBundles.length }, ...categories];
  }, [searchedProducts, masterCategories, searchedBundles]);

  const filteredProducts = useMemo(() => {
    if (selectedCategory === COMBOS_CATEGORY_KEY) return [];
    if (!selectedCategory) return searchedProducts;

    return searchedProducts.filter((product: any) =>
      isSameCategory(product.category, selectedCategory),
    );
  }, [searchedProducts, selectedCategory]);

  useEffect(() => {
    if (!selectedCategory) return;

    const selectedStillExists = categoryOptions.some((category) =>
      isSameCategory(category.key, selectedCategory),
    );

    if (!selectedStillExists) {
      setSelectedCategory("");
    }
  }, [categoryOptions, selectedCategory, setSelectedCategory]);

  return {
    categoryNameById,
    productsForPos,
    searchedProducts,
    searchedBundles,
    visibleBundles,
    categoryOptions,
    filteredProducts,
  };
}
