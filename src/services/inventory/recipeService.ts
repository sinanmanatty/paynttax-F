import api from "../../api/api";

// ─── Types ───────────────────────────────────────────────────────────────
// Mirrors backend schemas/inventory/recipeSchema.py

export interface RecipeItemPayload {
  id?: number;               // present -> update existing row, absent -> insert
  raw_material_id: number;
  quantity: number;
  unit?: string;
}

export interface RecipeItem {
  id: number;
  raw_material_id: number;
  quantity: number;
  unit?: string;
}

export interface RecipeCreatePayload {
  product_id: number;
  yield_qty: number;
  instructions?: string;
  items: RecipeItemPayload[];
}

export interface RecipeUpdatePayload {
  yield_qty?: number;
  instructions?: string;
  items?: RecipeItemPayload[];
}

export interface Recipe {
  id: number;
  admin_id: number;
  product_id: number;
  yield_qty: number;
  instructions?: string;
  created_at: string;
  updated_at: string;
  items: RecipeItem[];
}

// ─── API Calls ───────────────────────────────────────────────────────────

export const getRecipes = () => api.get("/recipe");

export const getRecipeById = (id: number) => api.get(`/recipe/${id}`);

export const getRecipeByProductId = (productId: number) =>
  api.get(`/recipe/by-product/${productId}`);

export const createRecipe = (payload: RecipeCreatePayload) =>
  api.post("/recipe", payload);

export const updateRecipe = (id: number, payload: RecipeUpdatePayload) =>
  api.put(`/recipe/${id}`, payload);

export const deleteRecipe = (id: number) => api.delete(`/recipe/${id}`);
