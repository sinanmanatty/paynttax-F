import api from "../../api/api";

export const getVehicles = () => api.get("/vehicle");
export const getVehicleById = (id: number) => api.get(`/vehicle/${id}`);
export const createVehicle = (data: any) => api.post("/vehicle", data);
export const updateVehicle = (id: number, data: any) =>
  api.put(`/vehicle/${id}`, data);
export const checkVehicleEditable = (id: number) =>
  api.get(`/vehicle/${id}/edit-check`);
export const getVehicleSummary = () => api.get("/vehicle/summary");
