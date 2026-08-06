import api from "../../api/api";

export interface StockAdjustmentType {
  id: number;
  name: string;
  effect: "in" | "out";
}

export interface StockAdjustmentTypePayload {
  name: string;
  effect: "in" | "out";
}

export const getStockAdjustmentTypes = () => api.get("/stock-adjustment-type");

export const createStockAdjustmentType = (payload: StockAdjustmentTypePayload) =>
  api.post("/stock-adjustment-type", payload);

export const updateStockAdjustmentType = (id: number, payload: StockAdjustmentTypePayload) =>
  api.put(`/stock-adjustment-type/${id}`, payload);
