import api from "../../api/api"; // adjust this import to match your actual axios instance path

export const getAllLedgers = () => api.get("/ledger");

export const getLedgerSummary = () => api.get("/ledger/summary");

export const searchLedgers = (q: string) =>
  api.get("/ledger/search", { params: { q } });

export const getLedgerById = (id: number) => api.get(`/ledger/${id}`);

export const createLedger = (payload: any) => api.post("/ledger", payload);

export const updateLedger = (id: number, payload: any) =>
  api.put(`/ledger/${id}`, payload);
