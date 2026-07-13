import api from "../../api/api";

export const getProducts = () => api.get("/product");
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
