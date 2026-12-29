import api from "../../api/api";
import { sharedGet } from "../../api/sharedGet";

// ─── Types ───────────────────────────────────────────────────────────────

export interface ProductCreate {
  product_name: string;
  product_code?: string;
  barcode?: string;

  category_id?: number;
  brand_id?: number;
  unit_id?: number;

  purchase_price: number;
  selling_price: number;
  wholesale_price?: number;

  tax_percentage?: number;
  hsn_code?: string;

  opening_stock?: number;
  minimum_stock?: number;
  maximum_stock?: number;

  description?: string;

  is_active?: boolean;
}

// If your update schema is different, modify this.
export interface ProductUpdate extends ProductCreate {}

// ─── API Calls ───────────────────────────────────────────────────────────

// Create Product
export const createProduct = (data: ProductCreate) =>
  api.post("/product", data);

// Get All Products
export const getAllProducts = () => sharedGet("/product");

// Product Summary
export const getProductSummary = () => api.get("/product/summary");

// Edit Check
export const checkProductEdit = (id: number) =>
  api.get(`/product/${id}/edit-check`);

// Get Product By ID
export const getProductById = (id: number) => api.get(`/product/${id}`);

// Update Product
export const updateProduct = (id: number, data: ProductUpdate) =>
  api.put(`/product/${id}`, data);
