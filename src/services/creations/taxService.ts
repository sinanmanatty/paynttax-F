import api from "../../api/api";

export const getAllTaxes = (params?: { tax_model_id?: number; country?: string; status?: string }) =>
  api.get("/tax", { params });

export const searchTaxes = (q: string) => api.get("/tax/search", { params: { q } });

export const getTaxById = (id: number) => api.get(`/tax/${id}`);

export const createTax = (payload: any) => api.post("/tax", payload);

export const updateTax = (id: number, payload: any) => api.put(`/tax/${id}`, payload);

export const deleteTax = (id: number) => api.delete(`/tax/${id}`);
