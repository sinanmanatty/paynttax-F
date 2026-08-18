import api from "../../api/api"; // adjust this import to match your actual axios instance path

// includeBankLedgers=true also returns each Bank's own auto-linked Ledger
// (hidden by default so it doesn't clutter the manual voucher-entry ledger
// picker / Ledger Master list). Ledger Report needs it true — pulling a
// bank account's own statement is a standard accounting requirement.
export const getAllLedgers = (includeBankLedgers = false) =>
  api.get("/ledger", { params: includeBankLedgers ? { include_bank_ledgers: true } : {} });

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
