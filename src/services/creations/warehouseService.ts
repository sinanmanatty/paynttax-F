import api from "../../api/api";

export const getWarehouses = () => api.get("/warehouse");
export const getWarehouseById = (id: number) => api.get(`/warehouse/${id}`);
export const createWarehouse = (data: any) => api.post("/warehouse", data);
export const updateWarehouse = (id: number, data: any) =>
  api.put(`/warehouse/${id}`, data);
export const checkWarehouseEditable = (id: number) =>
  api.get(`/warehouse/${id}/edit-check`);
export const getWarehouseSummary = () => api.get("/warehouse/summary");
