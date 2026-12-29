import api from "../../api/api";

/** A billing counter as the POS sees it: who has it open now, if anyone. */
export type TillCounter = {
  id: number;
  name: string;
  code: string | null;
  branch_id: number | null;
  branch_name: string | null;
  is_active: boolean;
  open_shift: { shift_id: number; opened_at: string; opened_by: string; opened_by_id: number; opened_by_role: string | null } | null;
};

export type TillMovement = {
  id: number;
  type: "payin" | "drop" | "payout";
  amount: number;
  reason: string | null;
  created_at: string;
  created_by: string;
  cancelled: boolean;
};

/** A counter shift with its money: the live figures while open, the Z report once closed. */
export type TillShift = {
  id: number;
  counter_id: number;
  counter_name: string | null;
  counter_code: string | null;
  branch_id: number | null;
  opened_by: number;
  opened_by_role: string | null;
  opened_by_name: string;
  opening_float: number;
  opened_at: string;
  closed_by: number | null;
  closed_by_name: string | null;
  closing_counted: number | null;
  expected_cash: number | null;
  running_expected_cash: number;
  variance: number | null;
  closed_at: string | null;
  status: "open" | "closed";
  notes: string | null;
  bills: number;
  sales_total: number;
  cancelled_bills: number;
  tenders: Record<string, number>;
  cash_sales: number;
  credit_sales: number;
  refund_count: number;
  refund_total: number;
  cash_refunds: number;
  cash_in: number;
  cash_out: number;
  payouts: number;
  cash_movements?: TillMovement[];
};

const data = <T,>(response: any): T => response?.data?.data as T;

export const getTillCounters = async () => data<TillCounter[]>(await api.get("/till/counters")) ?? [];
export const getTillCurrent = async () => data<TillShift | null>(await api.get("/till/current"));
export const getTillShift = async (id: number) => data<TillShift>(await api.get(`/till/${id}`));
export const openTill = async (body: { counter_id: number; opening_float: number; notes?: string }) =>
  data<TillShift>(await api.post("/till/open", body));
export const addTillCash = async (id: number, body: { type: "payin" | "drop"; amount: number; reason?: string }) =>
  data<TillMovement>(await api.post(`/till/${id}/cash`, body));
export const closeTill = async (id: number, body: { closing_counted: number; notes?: string }) =>
  data<TillShift>(await api.put(`/till/${id}/close`, body));

export type CounterShiftReport = {
  shifts: TillShift[];
  by_counter: Array<{ counter_id: number; counter_name: string | null; counter_code: string | null; shifts: number;
    bills: number; sales_total: number; cash_sales: number; refund_total: number; variance: number }>;
};

export const getCounterShiftReport = async (params: { from_date: string; to_date: string; counter_id?: number; user?: string; branch_id?: number }) =>
  data<CounterShiftReport>(await api.get("/reports/counter-shifts", { params }));

/** Server times are naive UTC: read them as UTC. */
export const utcDate = (value?: string | null) => {
  if (!value) return null;
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`);
};
