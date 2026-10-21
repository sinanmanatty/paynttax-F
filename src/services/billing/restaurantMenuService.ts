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

export const updateRestaurantMenuConfig = (payload: { enabled: boolean; product_ids: number[] }) =>
  api.put("/restaurant-menu/config", payload);

export const getRestaurantFavorites = () => api.get("/restaurant-menu/favorites");

export const addRestaurantFavorite = (productId: number) =>
  api.post(`/restaurant-menu/favorites/${productId}`);

export const removeRestaurantFavorite = (productId: number) =>
  api.delete(`/restaurant-menu/favorites/${productId}`);

export const getRestaurantPopular = (limit = 12) =>
  api.get("/restaurant-menu/popular", { params: { limit } });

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

