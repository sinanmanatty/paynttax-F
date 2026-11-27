import api from "../../api/api";

// Cashier shift / cash-drawer register -- see backend
// route_handler/billing/ShiftRouteHandler.py and
// repository/billing/ShiftRepository.py. One open shift per (admin_id,
// opened_by) -- get_current_shift returns the CALLING user's own open
// shift, not "the" tenant-wide one.

export type ShiftStatus = "open" | "closed";

export type CashMovement = {
  id: number;
  // Nullable: a back-office expense (Petty Cash Book) has no shift.
  shift_id: number | null;
  type: "payout" | "payin";
  amount: number;
  reason: string | null;
  expense_account_id: number | null;
  expense_ledger_name: string | null;
  created_by: number;
  created_at: string;
  // Petty cash fund the payout was paid from (null = general/legacy Cash in Hand).
  fund_ledger_id?: number | null;
  branch_id?: number | null;
};

// A Petty Cash Book row -- always a payout, from either source (POS
// drawer or back-office/safe). See GET /expenses.
export type Expense = CashMovement & {
  source: "pos" | "backoffice";
  fund_ledger_name?: string | null;
  status?: "posted" | "cancelled";
};

// A selectable petty cash source: general Cash in Hand (balance not tracked)
// or a named CASH-IN-HAND fund with its GL balance. See GET /petty-cash/funds.
export type PettyCashFund = {
  id: number;
  name: string;
  code?: string | null;
  kind: "general" | "fund";
  is_default?: boolean;
  balance: number | null;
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
  data: {
    type: "payout" | "payin";
    amount: number;
    reason?: string;
    // Required by the backend when type === "payout".
    expense_account_id?: number;
  },
) => api.post(`/shifts/${id}/cash-movements`, data);

export const getCashMovements = (id: number) => api.get(`/shifts/${id}/cash-movements`);

// ── Petty Cash Book (Phase 3) — back-office expenses, no shift ─────────

export const createExpense = (data: {
  amount: number;
  reason?: string;
  expense_account_id: number;
  // Required by the backend once the tenant has named funds.
  fund_ledger_id?: number;
  date?: string;
  // One key per submission attempt: an uncertain retry of the same expense returns the saved one.
  idempotency_key?: string;
}) => api.post("/expenses", data);

export const getExpenses = (params?: {
  date_from?: string;
  date_to?: string;
  // "petty" = dedicated Petty Cash ledger only, "backoffice" = all back-office funds, "cash" = general/legacy Cash in Hand, or a fund ledger id.
  fund?: string;
  limit?: number;
  offset?: number;
}) => api.get("/expenses", { params: params ?? {} });

export const getPettyCashFunds = () => api.get("/petty-cash/funds");

export const cancelExpense = (id: number) => api.put(`/expenses/${id}/cancel`);
