import api from "../../api/api";
import { sharedGet } from "../../api/sharedGet";

export const getBanks = () => sharedGet("/bank");
export const getBankById = (id: number) => api.get(`/bank/${id}`);
export const createBank = (data: any) => api.post("/bank", data);
export const updateBank = (id: number, data: any) =>
  api.put(`/bank/${id}`, data);
export const checkBankEditable = (id: number) =>
  api.get(`/bank/${id}/edit-check`);
export const getBankSummary = () => api.get("/bank/summary");
