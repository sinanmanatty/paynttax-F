import api from "../../api/api";

export interface PaymentModeMaster {
  id: number;
  admin_id: number;
  name: string;
  mode_type: string;
  bank_id?: number | null;
  ledger_id?: number | null;
  bank_name?: string | null;
  ledger_name?: string | null;
  is_active: boolean;
}

export const getPaymentModes = () => api.get("/payment-mode");

export const createPaymentMode = (payload: any) => api.post("/payment-mode", payload);

export const updatePaymentMode = (id: number, payload: any) =>
  api.put(`/payment-mode/${id}`, payload);
