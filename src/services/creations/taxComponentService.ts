import api from "../../api/api";

export const getAllTaxComponents = (params?: { tax_id?: number; status?: string }) =>
  api.get("/tax-components", { params });

export const getComponentsByTax = (taxId: number) => api.get(`/tax/${taxId}/components`);

export const searchTaxComponents = (q: string) => api.get("/tax-components/search", { params: { q } });

export const getTaxComponentById = (id: number) => api.get(`/tax-components/${id}`);

export const createTaxComponent = (payload: any) => api.post("/tax-components", payload);

export const updateTaxComponent = (id: number, payload: any) => api.put(`/tax-components/${id}`, payload);

export const deleteTaxComponent = (id: number) => api.delete(`/tax-components/${id}`);
