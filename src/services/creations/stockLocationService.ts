import api from "../../api/api";

export const getStockLocations = () => api.get("/stock-location");
export const getStockLocationPreference = () => api.get("/stock-location/preference");
export const updateStockLocationPreference = (stockLocationId: number) =>
  api.put("/stock-location/preference", { stock_location_id: stockLocationId });
export const getStockLocationById = (id: number) => api.get(`/stock-location/${id}`);
export const createStockLocation = (data: any) => api.post("/stock-location", data);
export const updateStockLocation = (id: number, data: any) =>
  api.put(`/stock-location/${id}`, data);
export const checkStockLocationEditable = (id: number) =>
  api.get(`/stock-location/${id}/edit-check`);
export const getStockLocationSummary = () => api.get("/stock-location/summary");
