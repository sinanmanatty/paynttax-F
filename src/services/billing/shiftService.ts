import api from "../../api/api";

// Cashier shift / cash-drawer register -- see backend
// route_handler/billing/ShiftRouteHandler.py and
// repository/billing/ShiftRepository.py. One open shift per (admin_id,
// opened_by) -- get_current_shift returns the CALLING user's own open
// shift, not "the" tenant-wide one.

export type ShiftStatus = "open" | "closed";

export type CashMovement = {
  id: number;
  shift_id: number;
  type: "payout" | "payin";
  amount: number;
  reason: string | null;
  created_by: number;
  created_at: string;
};

export type Shift = {
  id: number;
  admin_id: number;
  opened_by: number;
  opening_float: number;
  opened_at: string;
  closed_by: number | null;
  closing_counted: number | null;
  expected_cash: number | null;
  variance: number | null;
  closed_at: string | null;
  status: ShiftStatus;
  notes: string | null;
};

// Only present on GET /shifts/current and GET /shifts/{id} (the detail
// routes) -- list/open/close responses return the plain Shift shape.
export type ShiftDetail = Shift & {
  running_expected_cash: number;
  cash_movements: CashMovement[];
};

export const openShift = (data: { opening_float: number; notes?: string }) =>
  api.post("/shifts/open", data);

export const getCurrentShift = () => api.get("/shifts/current");

export const getShiftById = (id: number) => api.get(`/shifts/${id}`);

export const getShifts = (params?: { limit?: number; offset?: number }) =>
  api.get("/shifts", { params: params ?? {} });

export const closeShift = (id: number, data: { closing_counted: number; notes?: string }) =>
  api.put(`/shifts/${id}/close`, data);

export const addCashMovement = (
  id: number,
  data: { type: "payout" | "payin"; amount: number; reason?: string },
) => api.post(`/shifts/${id}/cash-movements`, data);

export const getCashMovements = (id: number) => api.get(`/shifts/${id}/cash-movements`);
