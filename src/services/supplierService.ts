import api from "../api/api"; // adjust this import to match your actual axios instance path

export const getAllSuppliers = () => api.get("/supplier");

export const getSupplierSummary = () => api.get("/supplier/summary");

export const getSupplierById = (id: number) => api.get(`/supplier/${id}`);

export const createSupplier = (payload: any) => api.post("/supplier", payload);

export const updateSupplier = (id: number, payload: any) =>
  api.put(`/supplier/${id}`, payload);