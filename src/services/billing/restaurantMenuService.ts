import api from "../../api/api";

export interface RestaurantMenuConfig {
  enabled: boolean;
  product_ids: number[];
  total_configured: number;
}

export interface PopularItem {
  product_id?: number | null;
  bundle_id?: number | null;
  name: string;
  price: number;
  units_sold: number;
  is_bundle: boolean;
  barcode?: string | null;
}

export const getRestaurantCatalog = () => api.get("/restaurant-menu/catalog");

export const getRestaurantMenuConfig = () => api.get("/restaurant-menu/config");

// Paid add-ons offered with a dish (Burger -> Extra Cheese). An add-on is a normal product.
export const getItemAddons = (productId: number) => api.get(`/restaurant-menu/addons/${productId}`);

export const saveItemAddons = (productId: number, addonProductIds: number[], requiredIds: number[] = [], promptIds: number[] = []) =>
  api.put(`/restaurant-menu/addons/${productId}`, {
    addon_product_ids: addonProductIds, required_ids: requiredIds, prompt_ids: promptIds,
  });

export const updateRestaurantMenuConfig = (payload: { enabled: boolean; product_ids: number[] }) =>
  api.put("/restaurant-menu/config", payload);

export const getRestaurantFavorites = () => api.get("/restaurant-menu/favorites");

export const addRestaurantFavorite = (productId: number) =>
  api.post(`/restaurant-menu/favorites/${productId}`);

export const removeRestaurantFavorite = (productId: number) =>
  api.delete(`/restaurant-menu/favorites/${productId}`);

export const getRestaurantPopular = (limit = 12) =>
  api.get("/restaurant-menu/popular", { params: { limit } });

// Active combos for taking orders (KOT permission; GET /bundle needs the BUNDLE permission).
export const getRestaurantCombos = () => api.get("/restaurant-menu/combos");

// ─── Custom Menu Sections ──────────────────────────────────────────────────

export interface MenuSectionItem {
  id: number;
  section_id: number;
  product_id: number;
  display_order: number;
  name: string;
  product_code?: string | null;
  category_id?: number | null;
  category_name?: string | null;
  price: number;
  image_url?: string | null;
  is_active: boolean;
}

export interface MenuSection {
  id: number;
  section_name: string;
  display_order: number;
  is_active: boolean;
  items_count: number;
  product_ids: number[];
  items?: MenuSectionItem[];
}

export interface MenuSectionCreatePayload {
  section_name: string;
  display_order?: number;
  is_active?: boolean;
}

export interface MenuSectionUpdatePayload {
  section_name?: string;
  display_order?: number;
  is_active?: boolean;
}

export const getMenuSections = (includeInactive = false) =>
  api.get<{ success: boolean; data: MenuSection[] }>("/restaurant-menu/sections", {
    params: { include_inactive: includeInactive },
  });

export const createMenuSection = (payload: MenuSectionCreatePayload) =>
  api.post<{ success: boolean; message: string; data: MenuSection }>("/restaurant-menu/sections", payload);

export const updateMenuSection = (sectionId: number, payload: MenuSectionUpdatePayload) =>
  api.put<{ success: boolean; message: string; data: MenuSection }>(`/restaurant-menu/sections/${sectionId}`, payload);

export const deleteMenuSection = (sectionId: number) =>
  api.delete<{ success: boolean; message: string }>(`/restaurant-menu/sections/${sectionId}`);

export const reorderMenuSections = (orders: { id: number; display_order: number }[]) =>
  api.put<{ success: boolean; message: string }>("/restaurant-menu/sections-reorder", { orders });

export const getMenuSectionItems = (sectionId: number) =>
  api.get<{ success: boolean; data: MenuSectionItem[] }>(`/restaurant-menu/sections/${sectionId}/products`);

export const addProductsToMenuSection = (sectionId: number, productIds: number[]) =>
  api.post<{ success: boolean; message: string; data: MenuSectionItem[] }>(`/restaurant-menu/sections/${sectionId}/products`, {
    product_ids: productIds,
  });

export const removeProductFromMenuSection = (sectionId: number, productId: number) =>
  api.delete<{ success: boolean; message: string }>(`/restaurant-menu/sections/${sectionId}/products/${productId}`);

export const reorderMenuSectionProducts = (
  sectionId: number,
  orders: { product_id: number; display_order: number }[]
) =>
  api.put<{ success: boolean; message: string }>(`/restaurant-menu/sections/${sectionId}/products-reorder`, { orders });


// ─── Branch item overrides ──────────────────────────────────────────────────
// A branch can hide a shared item, sell it at its own price or send it to its own kitchen.
export interface BranchItemOverride {
  id: number;
  branch_id: number;
  product_id: number;
  is_available: boolean | null;
  selling_price_exc_tax: number | null;
  selling_price_inc_tax: number | null;
  kitchen_id: number | null;
}

export const getBranchItemOverrides = (branchId?: number | null) =>
  api.get("/restaurant-menu/branch-overrides", { params: branchId ? { branch_id: branchId } : {} });

export const getBranchOverrideKitchens = (branchId?: number | null) =>
  api.get("/restaurant-menu/branch-override-kitchens", { params: branchId ? { branch_id: branchId } : {} });

export const saveBranchItemOverride = (
  productId: number,
  payload: {
    branch_id?: number | null;
    is_available: boolean | null;
    price: number | null;
    price_mode?: "inc" | "exc";
    kitchen_id: number | null;
  }
) => api.put(`/restaurant-menu/branch-overrides/${productId}`, payload);

export const resetBranchItemOverride = (productId: number, branchId?: number | null) =>
  api.delete(`/restaurant-menu/branch-overrides/${productId}`, { params: branchId ? { branch_id: branchId } : {} });

export interface BranchItemHistoryRow {
  id: number;
  created_at: string | null;
  action: "save" | "reset" | "lock" | "unlock";
  branch_id: number | null;
  branch_name: string | null;
  product_id: number | null;
  product_name: string | null;
  actor_id: number | null;
  actor_role: string | null;
  before: Record<string, any> | null;
  after: Record<string, any> | null;
}

export const getBranchPriceLocks = () => api.get("/restaurant-menu/branch-price-locks");

export const setBranchPriceLocks = (productIds: number[], locked: boolean) =>
  api.put("/restaurant-menu/branch-price-locks", { product_ids: productIds, locked });

export const bulkSaveBranchItems = (payload: {
  branch_ids: number[];
  product_ids: number[];
  fields: Array<"is_available" | "price" | "kitchen_id">;
  is_available?: boolean | null;
  price?: number | null;
  price_mode?: "inc" | "exc";
  kitchen_id?: number | null;
}) => api.post("/restaurant-menu/branch-overrides-bulk", payload);

export const copyBranchItems = (payload: {
  from_branch_id: number;
  to_branch_ids: number[];
  product_ids?: number[] | null;
  overwrite: boolean;
}) => api.post("/restaurant-menu/branch-overrides-copy", payload);

export const getBranchItemHistory = (params: { branch_id?: number | null; product_id?: number | null; limit?: number }) =>
  api.get("/restaurant-menu/branch-overrides-history", { params });
