import api from "../api/api";

export type BillingInterval = "monthly" | "yearly";
export type SubscriptionStateName = "legacy" | "trial" | "active" | "grace" | "expired";

export type PlanPrice = {
  currency: string;
  billing_interval: BillingInterval;
  amount: number;
};

export type Plan = {
  id: number;
  code: string;
  name: string;
  description: string | null;
  max_users: number;
  max_branches: number;
  is_active: boolean;
  sort_order: number;
  prices: PlanPrice[];
};

export type SubscriptionState = {
  state: SubscriptionStateName;
  read_only: boolean;
  days_left: number | null;
  ends_at: string | null;
  grace_ends_at: string | null;
  plan: { id: number; code: string; name: string; max_users: number; max_branches: number } | null;
  billing_interval: BillingInterval | null;
  currency: string | null;
};

export type SubscriptionPayment = {
  id: number;
  plan_code: string;
  plan_name: string;
  billing_interval: BillingInterval;
  periods: number;
  currency: string;
  amount: number;
  list_amount: number;
  method: string;
  reference: string;
  note: string | null;
  period_start: string;
  period_end: string;
  recorded_by_role: string;
  recorded_by_name: string | null;
  created_at: string;
  voided: boolean;
  voided_at: string | null;
  void_reason: string | null;
};

export type CompanySubscription = {
  subscription: SubscriptionState;
  payments: SubscriptionPayment[];
};

export type RecordPaymentInput = {
  plan_id: number;
  billing_interval: BillingInterval;
  periods: number;
  currency: string;
  amount: number;
  method: string;
  reference: string;
  note?: string;
  plan_change_confirmed?: boolean;
};

export type PlanInput = {
  code?: string;
  name: string;
  description?: string | null;
  max_users: number;
  max_branches: number;
  is_active: boolean;
  sort_order: number;
  prices: PlanPrice[];
};

export const PAYMENT_METHODS: { value: string; label: string }[] = [
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "upi", label: "UPI" },
  { value: "cash", label: "Cash" },
  { value: "cheque", label: "Cheque" },
  { value: "card", label: "Card" },
  { value: "other", label: "Other" },
];

/** Event fired by the API client when the server answers 402 (read-only). */
export const SUBSCRIPTION_READ_ONLY_EVENT = "paynttax:subscription-read-only";

// Tenant (admin / staff)
export const getMySubscription = async (): Promise<SubscriptionState> =>
  (await api.get("/subscription/me")).data.data;

// Any signed-in account
export const getActivePlans = async (): Promise<Plan[]> =>
  (await api.get("/plans")).data.data;

// Super Admin / Administrator, per company
export const getCompanySubscription = async (adminId: number): Promise<CompanySubscription> =>
  (await api.get(`/admin/${adminId}/subscription`)).data.data;

export const startCompanyTrial = async (adminId: number, planId?: number, days?: number): Promise<CompanySubscription> =>
  (await api.post(`/admin/${adminId}/subscription/trial`, { plan_id: planId ?? null, days: days ?? null })).data.data;

export const recordCompanyPayment = async (adminId: number, input: RecordPaymentInput): Promise<CompanySubscription> =>
  (await api.post(`/admin/${adminId}/subscription/payments`, input)).data.data;

export const voidCompanyPayment = async (adminId: number, paymentId: number, reason: string): Promise<CompanySubscription> =>
  (await api.post(`/admin/${adminId}/subscription/payments/${paymentId}/void`, { reason })).data.data;

// Administrator: plan catalogue
export const getAllPlans = async (): Promise<Plan[]> =>
  (await api.get("/administrator/plans")).data.data;

export const createPlan = async (input: PlanInput): Promise<Plan> =>
  (await api.post("/administrator/plans", input)).data.data;

export const updatePlan = async (planId: number, input: Omit<PlanInput, "code">): Promise<Plan> =>
  (await api.put(`/administrator/plans/${planId}`, input)).data.data;

/** Readable message from an API error (FastAPI `detail` string or validation list). */
export const apiErrorMessage = (error: unknown, fallback: string): string => {
  const detail = (error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail) && detail.length) {
    const first = detail[0] as { msg?: string };
    if (first?.msg) return first.msg;
  }
  return fallback;
};

export const formatDate = (value: string | null | undefined): string => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
};

export const formatMoney = (amount: number, currency: string): string =>
  `${currency} ${Number(amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
