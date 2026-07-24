import api from "../../api/api"; // adjust this import to match your actual axios instance path

export const getAllLedgers = () => api.get("/ledger");

export const getPaymentModeLedgers = async () => {
  const res = await getAllLedgers();
  const ledgers = res?.data?.data ?? res?.data ?? [];
  return ledgers
    .filter((ledger: any) => ledger.status !== "Suspended" && ledger.list_in_payment_mode)
    .map((ledger: any) => ledger.ledger_name)
    .filter(Boolean);
};

export const getLedgerSummary = () => api.get("/ledger/summary");

export const searchLedgers = (q: string) =>
  api.get("/ledger/search", { params: { q } });

export const getLedgerById = (id: number) => api.get(`/ledger/${id}`);

export const createLedger = (payload: any) => api.post("/ledger", payload);

export const updateLedger = (id: number, payload: any) =>
  api.put(`/ledger/${id}`, payload);
