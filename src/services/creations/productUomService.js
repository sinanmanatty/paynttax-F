import api from "../../api/api";

export const getProductUnits = (productId) => api.get(`/product/${productId}/units`);
export const setProductBaseUnit = (productId, unitId) =>
  api.put(`/product/${productId}/base-unit`, { unit_id: unitId });
export const createProductUnit = (productId, payload) =>
  api.post(`/product/${productId}/units`, payload);
export const updateProductUnit = (productId, mappingId, payload) =>
  api.put(`/product/${productId}/units/${mappingId}`, payload);
