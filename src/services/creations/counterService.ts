import api from "../../api/api";

export const getCounters = () => api.get("/counter");
export const getCounterById = (id: number) => api.get(`/counter/${id}`);
export const createCounter = (data: any) => api.post("/counter", data);
export const updateCounter = (id: number, data: any) =>
  api.put(`/counter/${id}`, data);
export const checkCounterEditable = (id: number) =>
  api.get(`/counter/${id}/edit-check`);
export const getCounterSummary = () => api.get("/counter/summary");
