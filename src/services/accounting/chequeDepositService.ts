import api from "../../api/api";

export interface ChequeDepositPayload {
  bank_id: number;
  deposit_date: string;
  receipt_ids: number[];
  remarks?: string;
}

export interface ChequePresentationPayload {
  presented_date?: string;
  remarks?: string;
}

export interface ChequeClearancePayload {
  cleared_date?: string;
}

export interface BatchDepositSlipClearancePayload {
  receipt_ids: number[];
  cleared_date?: string;
}

export async function createDepositSlip(payload: ChequeDepositPayload) {
  const response = await api.post("/cheques/deposit", payload);
  return response.data;
}

export async function voidDepositSlip(slipId: number, reason: string) {
  const response = await api.post(`/cheques/deposit-slips/${slipId}/void`, { reason });
  return response.data;
}

export async function getDepositSlips(params?: {
  from_date?: string;
  to_date?: string;
  bank_id?: number;
}) {
  const response = await api.get("/cheques/deposit-slips", { params });
  return response.data;
}

export async function getDepositSlipById(slipId: number) {
  const response = await api.get(`/cheques/deposit-slips/${slipId}`);
  return response.data;
}

export async function markPaymentPresented(
  paymentId: number,
  payload?: ChequePresentationPayload,
) {
  const response = await api.post(`/payment/${paymentId}/present`, payload || {});
  return response.data;
}

// ── CHEQUE CLEARANCE (AG-CHQ-03C Phase 2 & 3) ──────────────────────────────

export async function clearIncomingCheque(receiptId: number, clearedDate?: string) {
  const payload: ChequeClearancePayload = clearedDate ? { cleared_date: clearedDate } : {};
  const response = await api.post(`/cheques/receipts/${receiptId}/clear`, payload);
  return response.data;
}

export async function unclearIncomingCheque(receiptId: number) {
  const response = await api.post(`/cheques/receipts/${receiptId}/unclear`);
  return response.data;
}

export async function clearOutgoingCheque(paymentId: number, clearedDate?: string) {
  const payload: ChequeClearancePayload = clearedDate ? { cleared_date: clearedDate } : {};
  const response = await api.post(`/cheques/payments/${paymentId}/clear`, payload);
  return response.data;
}

export async function unclearOutgoingCheque(paymentId: number) {
  const response = await api.post(`/cheques/payments/${paymentId}/unclear`);
  return response.data;
}

export async function clearDepositSlipItems(
  slipId: number,
  receiptIds: number[],
  clearedDate?: string,
) {
  const payload: BatchDepositSlipClearancePayload = {
    receipt_ids: receiptIds,
    cleared_date: clearedDate,
  };
  const response = await api.post(`/cheques/deposit-slips/${slipId}/clear-items`, payload);
  return response.data;
}
