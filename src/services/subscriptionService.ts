import api from "../api/api";
import { numberLocale } from "../utils/currency";

export type BillingInterval = "monthly" | "yearly";
export type SubscriptionStateName = "legacy" | "trial" | "active" | "grace" | "expired";

export type OfferDiscountType = "percentage" | "flat";
export type OfferEligibility = "all" | "first_purchase";
export type OfferStatus = "active" | "scheduled" | "expired" | "paused";

export type PlanOfferSummary = {
  id: number;
  name: string;
  badge_text: string | null;
  discount_type: OfferDiscountType;
  discount_value: number;
  eligibility: OfferEligibility;
  ends_at: string | null;
};

export type PlanOffer = {
  id: number;
  name: string;
  badge_text: string | null;
  plan_id: number | null;
  plan_name: string | null;
  billing_interval: BillingInterval | null;
  currency: string | null;
  discount_type: OfferDiscountType;
  discount_value: number;
  eligibility: OfferEligibility;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  status: OfferStatus;
  created_at: string | null;
  updated_at: string | null;
};

export type PlanOfferInput = {
  name: string;
  badge_text?: string | null;
  plan_id?: number | null;
  billing_interval?: BillingInterval | null;
  currency?: string | null;
  discount_type: OfferDiscountType;
  discount_value: number;
  eligibility: OfferEligibility;
  duration_days?: number | null;
  starts_at?: string | null;
  ends_at?: string | null;
  is_active: boolean;
};

export type PlanPrice = {
  currency: string;
  billing_interval: BillingInterval;
  amount: number;
  list_amount?: number;
  offer_amount?: number | null;
  discount_amount?: number;
  offer?: PlanOfferSummary | null;
};

export type Plan = {
  id: number;
  code: string;
  name: string;
  description: string | null;
  max_users: number;
  max_branches: number;
  /** null = unlimited */
  max_warehouses: number | null;
  is_active: boolean;
  /** false for the hidden trial plan */
  is_sellable: boolean;
  sort_order: number;
  prices: PlanPrice[];
  plan_offers?: PlanOffer[];
};

export type SubscriptionState = {
  state: SubscriptionStateName;
  read_only: boolean;
  days_left: number | null;
  /** Length of the trial as granted; null outside a trial. */
  trial_days?: number | null;
  ends_at: string | null;
  grace_ends_at: string | null;
  plan: {
    id: number;
    code: string;
    name: string;
    max_users: number;
    max_branches: number;
    max_warehouses: number | null;
  } | null;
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
  discount_amount?: number;
  offer_id?: number | null;
  offer_name?: string | null;
  tax_label: string | null;
  tax_rate: number | null;
  tax_amount: number;
  total_amount: number;
  seller_name: string | null;
  seller_tax_number: string | null;
  method: string;
  paid_on: string | null;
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

export type CompanyBilling = {
  /** The only currency this company can be billed in. */
  currency: string | null;
  country: string | null;
  tax_label: string | null;
  tax_rate: number;
};

export type PlanRequestQuote = {
  currency: string;
  list_amount?: number | null;
  discount_amount?: number | null;
  offer_name?: string | null;
  amount: number | null;
  tax_label: string | null;
  tax_rate: number;
  tax_amount: number | null;
  total_amount: number | null;
};

/** A company asking its account manager for a plan. */
export type PlanRequest = {
  id: number;
  admin_id: number;
  company_name: string | null;
  company_country: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  plan_id: number;
  plan_name: string | null;
  billing_interval: BillingInterval;
  note: string | null;
  status: "pending" | "completed" | "cancelled";
  requested_by_name: string | null;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
  payment_id: number | null;
  quote: PlanRequestQuote | null;
};

export type CompanySubscription = {
  subscription: SubscriptionState;
  payments: SubscriptionPayment[];
  billing: CompanyBilling;
  pending_request: PlanRequest | null;
};

export type LimitUsage = { used: number; allowed: number | null };

/** GET /subscription/overview: the company admin's own Plan & Billing page. */
export type BillingOverview = CompanySubscription & {
  usage: { users: LimitUsage; branches: LimitUsage; warehouses: LimitUsage };
  contact: { name: string; email: string | null; phone: string | null } | null;
  /** False when the server refuses online payment (production without a live gateway). */
  self_pay_enabled?: boolean;
};

export type RecordPaymentInput = {
  plan_id: number;
  billing_interval: BillingInterval;
  periods: number;
  currency: string;
  amount: number;
  method: string;
  /** Optional for cash only: the server then issues the receipt number. */
  reference?: string;
  note?: string;
  /** yyyy-mm-dd, the day the money was received. */
  paid_on?: string;
  plan_change_confirmed?: boolean;
  offer_id?: number | null;
};

export type PlanInput = {
  code?: string;
  name: string;
  description?: string | null;
  max_users: number;
  max_branches: number;
  max_warehouses: number | null;
  is_active: boolean;
  sort_order: number;
  prices: PlanPrice[];
};

/** What the Reference box asks for, per payment mode. Cash gets a system receipt number when left blank. */
export const REFERENCE_HINTS: Record<string, { label: string; placeholder: string; required: boolean }> = {
  bank_transfer: { label: "Reference (UTR / bank ref. no.)", placeholder: "UTR or bank reference", required: true },
  upi: { label: "Reference (UPI transaction ID)", placeholder: "UPI transaction ID", required: true },
  cheque: { label: "Reference (cheque no.)", placeholder: "Cheque number", required: true },
  card: { label: "Reference (card approval / auth code)", placeholder: "Approval code", required: true },
  cash: { label: "Receipt no. (optional)", placeholder: "Leave blank to auto-generate (RCPT-00001)", required: false },
  other: { label: "Reference", placeholder: "Reference number", required: true },
};

/** India: cash receipts of Rs 2,00,000 or more in a day are restricted (Income-tax Act s.269ST). Warn only. */
export const CASH_LIMIT_INR = 200000;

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

// Every page mounts its own Layout, so the banner remounts on each page
// switch. Keep the last answer for the signed-in session so it renders
// instantly (no blank-then-pop-in) and re-ask the server only when stale.
const STATUS_MAX_AGE_MS = 60_000;
let statusCache: { token: string | null; at: number; value: SubscriptionState } | null = null;
let statusInflight: { token: string | null; promise: Promise<SubscriptionState> } | null = null;

const currentToken = () => {
  try {
    return localStorage.getItem("token");
  } catch {
    return null;
  }
};

/** Last known status for the current login, or null (never another user's). */
export const peekMySubscription = (): SubscriptionState | null =>
  statusCache && statusCache.token === currentToken() ? statusCache.value : null;

export const isMySubscriptionFresh = (): boolean =>
  statusCache !== null && statusCache.token === currentToken() && Date.now() - statusCache.at < STATUS_MAX_AGE_MS;

/** One shared request at a time; `force` skips the freshness check. */
export const refreshMySubscription = (force = false): Promise<SubscriptionState> => {
  const token = currentToken();
  if (!force && statusCache && statusCache.token === token && isMySubscriptionFresh()) {
    return Promise.resolve(statusCache.value);
  }
  if (statusInflight && statusInflight.token === token) return statusInflight.promise;
  const promise = getMySubscription()
    .then((value) => {
      if (currentToken() === token) statusCache = { token, at: Date.now(), value };
      return value;
    })
    .finally(() => {
      if (statusInflight?.promise === promise) statusInflight = null;
    });
  statusInflight = { token, promise };
  return promise;
};

export const clearMySubscriptionCache = () => {
  statusCache = null;
  statusInflight = null;
};

// Company admin only
export const getBillingOverview = async (): Promise<BillingOverview> =>
  (await api.get("/subscription/overview")).data.data;

export const createPlanRequest = async (input: {
  plan_id: number;
  billing_interval: BillingInterval;
  note?: string;
}): Promise<{ message: string; data: PlanRequest }> => {
  const res = await api.post("/subscription/requests", input);
  return { message: res.data.message, data: res.data.data };
};

export type SubscriptionCheckoutOrder = {
  id: number;
  order_id: string;
  admin_id: number;
  plan_id: number;
  plan_name: string | null;
  billing_interval: BillingInterval;
  periods: number;
  currency: string;
  amount: number;
  list_amount?: number | null;
  discount_amount?: number | null;
  offer_id?: number | null;
  offer_name?: string | null;
  tax_amount: number;
  total_amount: number;
  gateway: string;
  status: "pending" | "completed" | "failed" | "cancelled";
  gateway_payment_id: string | null;
  payment_id: number | null;
  created_at: string;
  updated_at: string;
};

export const initiateSelfPayOrder = async (input: {
  plan_id: number;
  billing_interval: BillingInterval;
  periods?: number;
}): Promise<SubscriptionCheckoutOrder> => {
  const res = await api.post("/subscription/self-pay/orders", {
    plan_id: input.plan_id,
    billing_interval: input.billing_interval,
    periods: input.periods ?? 1,
  });
  return res.data.data;
};

export const confirmSelfPayOrder = async (input: {
  order_id: string;
  gateway_payment_id?: string;
  payment_method?: string;
  reference?: string;
}): Promise<{
  order: SubscriptionCheckoutOrder;
  subscription: SubscriptionState;
  payment?: SubscriptionPayment | null;
}> => {
  const res = await api.post("/subscription/self-pay/confirm", {
    order_id: input.order_id,
    gateway_payment_id: input.gateway_payment_id,
    payment_method: input.payment_method ?? "mock_card",
    reference: input.reference,
  });
  clearMySubscriptionCache();
  return res.data.data;
};

export const cancelPlanRequest = async (requestId: number): Promise<PlanRequest> =>
  (await api.post(`/subscription/requests/${requestId}/cancel`)).data.data;

// Super Admin / Administrator: open requests from their companies.
export const getPlanRequests = async (): Promise<PlanRequest[]> =>
  (await api.get("/plan-requests")).data.data;

// Any signed-in account
export const getActivePlans = async (adminId?: number): Promise<Plan[]> =>
  (await api.get("/plans", adminId ? { params: { admin_id: adminId } } : undefined)).data.data;

// Super Admin / Administrator, per company
export const getCompanySubscription = async (adminId: number): Promise<CompanySubscription> =>
  (await api.get(`/admin/${adminId}/subscription`)).data.data;

export const startCompanyTrial = async (adminId: number, planId?: number, days?: number): Promise<CompanySubscription> =>
  (await api.post(`/admin/${adminId}/subscription/trial`, { plan_id: planId ?? null, days: days ?? null })).data.data;

export const extendCompanyTrial = async (adminId: number, days: number, reason: string): Promise<CompanySubscription> =>
  (await api.post(`/admin/${adminId}/subscription/extend-trial`, { days, reason })).data.data;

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

export const getAllPlanOffers = async (): Promise<PlanOffer[]> =>
  (await api.get("/administrator/plan-offers")).data.data;

export const createPlanOffer = async (input: PlanOfferInput): Promise<PlanOffer> =>
  (await api.post("/administrator/plan-offers", input)).data.data;

export const updatePlanOffer = async (offerId: number, input: Partial<PlanOfferInput>): Promise<PlanOffer> =>
  (await api.put(`/administrator/plan-offers/${offerId}`, input)).data.data;

export const removePlanOffer = async (offerId: number): Promise<{ id: number; removed: boolean; archived: boolean }> =>
  (await api.delete(`/administrator/plan-offers/${offerId}`)).data.data;

export type SubscriptionPaymentReportRow = SubscriptionPayment & {
  admin_id: number;
  company_name: string | null;
  country: string | null;
  super_admin_id: number | null;
  plan_id: number;
};

export type CurrencyPaymentTotal = {
  currency: string;
  payment_count: number;
  list_amount: number;
  discount_amount: number;
  net_amount: number;
  tax_amount: number;
  total_amount: number;
};

export type SubscriptionPaymentsReport = {
  rows: SubscriptionPaymentReportRow[];
  totals_by_currency: CurrencyPaymentTotal[];
};

export type SubscriptionRenewalReportRow = {
  admin_id: number;
  company_name: string | null;
  country: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  seller_name: string | null;
  plan_id: number;
  plan_name: string;
  state: SubscriptionStateName;
  read_only: boolean;
  days_left: number;
  ends_at: string | null;
  grace_ends_at: string | null;
  billing_interval: BillingInterval | null;
  currency: string | null;
};

export type SubscriptionRenewalsReport = {
  rows: SubscriptionRenewalReportRow[];
  counts: {
    expired: number;
    grace: number;
    trial: number;
    active_expiring: number;
    total: number;
  };
};

export const getSubscriptionPaymentsReport = async (params?: {
  from_date?: string;
  to_date?: string;
  plan_id?: number;
  currency?: string;
  include_voided?: boolean;
}): Promise<SubscriptionPaymentsReport> =>
  (await api.get("/subscription/payments-report", { params })).data.data;

export const getSubscriptionRenewalsReport = async (params?: {
  days?: number;
  state?: string;
}): Promise<SubscriptionRenewalsReport> =>
  (await api.get("/subscription/renewals-report", { params })).data.data;

export const runSubscriptionReminders = async (): Promise<{
  checked: number;
  sent: number;
  skipped: number;
  failed: number;
}> => (await api.post("/subscription/reminders/run")).data.data;

export const sendCompanyReminder = async (
  adminId: number,
): Promise<{ admin_id: number; company_name: string | null; sent_channels: string[]; recipient: string }> =>
  (await api.post(`/admin/${adminId}/subscription/remind`)).data.data;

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
  `${currency} ${Number(amount).toLocaleString(numberLocale(currency), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Tax on subscription payments, by company country (canonical lower-case name).
export type TaxRate = { country: string; tax_label: string; rate: number };

export const getTaxRates = async (): Promise<TaxRate[]> =>
  (await api.get("/tax-rates")).data.data;

export const saveTaxRate = async (input: TaxRate): Promise<TaxRate> =>
  (await api.put("/administrator/tax-rates", input)).data.data;

export const setCountryOwner = async (
  superAdminId: number,
  input: { is_owner: boolean; legal_name?: string | null; tax_number?: string | null },
) => (await api.put(`/super_admin/${superAdminId}/country-owner`, input)).data.data;

const COUNTRY_ALIASES: Record<string, string> = {
  uae: "united arab emirates",
  "u.a.e": "united arab emirates",
  emirates: "united arab emirates",
  ksa: "saudi arabia",
  saudi: "saudi arabia",
};

/** Same folding as the server's country matching (utils/countryConfig.py). */
export const canonicalCountry = (name: string | null | undefined): string => {
  const key = (name || "").trim().toLowerCase();
  return COUNTRY_ALIASES[key] ?? key;
};

export const titleCase = (value: string) => value.replace(/\b\w/g, (c) => c.toUpperCase());
