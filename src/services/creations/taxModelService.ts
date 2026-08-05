import api from "../../api/api";

export const getAllTaxModels = () => api.get("/tax-models");

export const searchTaxModels = (q: string) =>
  api.get("/tax-models/search", { params: { q } });

export const getTaxModelById = (id: number) => api.get(`/tax-models/${id}`);

export const createTaxModel = (payload: any) => api.post("/tax-models", payload);

export const updateTaxModel = (id: number, payload: any) =>
  api.put(`/tax-models/${id}`, payload);

export const deleteTaxModel = (id: number) => api.delete(`/tax-models/${id}`);
