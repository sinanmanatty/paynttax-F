import api from "../../api/api";
import { sharedGet } from "../../api/sharedGet";

export const getProducts = () => sharedGet("/product");
export const getProductById = (id: number) => api.get(`/product/${id}`);
export const createProduct = (payload: any) => api.post("/product", payload);
export const updateProduct = (id: number, payload: any) =>
  api.put(`/product/${id}`, payload);
export const deleteProduct = (id: number) => api.delete(`/product/${id}`);
export const checkProductEditable = (id: number) =>
  api.get(`/product/${id}/edit-check`);
export const getProductSummary = () => api.get("/product/summary");

// Opening stock sub-routes
export const addOpeningStock = (
  productId: number,
  payload: {
    location_id: number;
    unit_id: number;
    quantity: number;
    purchase_cost: number;
  },
) => api.post(`/product/${productId}/opening-stock`, payload);

export const deleteOpeningStock = (productId: number, entryId: number) =>
  api.delete(`/product/${productId}/opening-stock/${entryId}`);

// Portion/Size variant grid (Distinct-SKU bulk create/edit, 2026-09-03) —
// see components/creation/productForm.tsx's "Add Portions" grid.
export const createProductVariantGroup = (payload: any) =>
  api.post("/product/bulk-variants", payload);
export const getProductVariantGroup = (variantGroupKey: string) =>
  api.get(`/product/variant-group/${encodeURIComponent(variantGroupKey)}`);
export const updateProductVariantGroup = (variantGroupKey: string, payload: any) =>
  api.put(`/product/variant-group/${encodeURIComponent(variantGroupKey)}`, payload);
