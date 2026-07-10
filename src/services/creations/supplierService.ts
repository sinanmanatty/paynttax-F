import api from "../../api/api";

export const getAllSuppliers = (params?: { direct_only?: boolean }) =>
  api.get("/supplier", { params });

export const getSupplierSummary = () => api.get("/supplier/summary");

export const getSupplierById = (id: number) => api.get(`/supplier/${id}`);

export const createSupplier = (payload: any) => api.post("/supplier", payload);

export const updateSupplier = (id: number, payload: any) =>
  api.put(`/supplier/${id}`, payload);
