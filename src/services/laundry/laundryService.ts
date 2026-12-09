// Laundry & Dry Cleaning API (backend route_handler/laundry/laundryRouteHandler.py).
import api from "../../api/api";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type LaundryAny = any;

const unwrap = (response: { data?: { data?: LaundryAny } }) => response.data?.data;

export type LaundryLineDraft = {
  client_ref: string;
  garment_type_id: number | null;
  service_id: number;
  qty: number;
  piece_count?: number;
  rate?: number | null;
  override_reason?: string;
  pieces?: { seq: number; colour?: string; brand?: string; conditions?: { type: string; location?: string }[] }[];
};

export type LaundryOrderBody = {
  idempotency_key: string;
  branch_id?: number | null;
  customer: { customer_id?: number | null; walk_in?: boolean; country_code?: string | null; mobile?: string; name?: string };
  promised_at?: string | null;
  lines: LaundryLineDraft[];
  addons: { addon_id: number; line_ref?: string; qty?: number }[];
  extra_charges?: { name: string; amount: number }[];
  discount_amount: number;
  payment: { method: string; amount: number; bank_id?: number | null; use_credit?: number };
  client_total?: number;
  notes?: string;
  order_type?: LaundryOrderType;
  pickup?: LaundryTrip | null;
  delivery?: LaundryTrip | null;
  offer_id?: number | null;
  coupon_code?: string | null;
};

export type LaundryOrderType = "walk_in" | "pickup" | "delivery" | "pickup_delivery";

export type LaundryTrip = {
  address?: string;
  date?: string;
  slot?: string;
  contact?: string;
  staff_id?: number | null;
  notes?: string;
};

export const laundryApi = {
  bootstrap: () => api.get("/laundry/bootstrap").then(unwrap),
  setupStatus: () => api.get("/laundry/setup/status").then(unwrap),
  getSettings: (branchId?: number | null) =>
    api.get("/laundry/settings", { params: branchId ? { branch_id: branchId } : {} }).then(unwrap),
  saveSettings: (body: LaundryAny) => api.put("/laundry/settings", body).then(unwrap),
  seed: (serviceTaxId: number | null) => api.post("/laundry/setup/seed", { service_tax_id: serviceTaxId }).then(unwrap),
  serviceTax: () => api.get("/laundry/service-tax").then(unwrap),
  applyServiceTax: (taxId: number | null) => api.put("/laundry/service-tax", { tax_id: taxId }).then(unwrap),

  garments: () => api.get("/laundry/garment-types").then(unwrap),
  saveGarment: (body: LaundryAny, id?: number) =>
    (id ? api.put(`/laundry/garment-types/${id}`, body) : api.post("/laundry/garment-types", body)).then(unwrap),
  services: () => api.get("/laundry/services").then(unwrap),
  saveService: (body: LaundryAny, id?: number) =>
    (id ? api.put(`/laundry/services/${id}`, body) : api.post("/laundry/services", body)).then(unwrap),
  addons: () => api.get("/laundry/addons").then(unwrap),
  saveAddon: (body: LaundryAny, id?: number) =>
    (id ? api.put(`/laundry/addons/${id}`, body) : api.post("/laundry/addons", body)).then(unwrap),
  prices: () => api.get("/laundry/price-matrix").then(unwrap),
  savePrices: (rows: LaundryAny[]) => api.put("/laundry/price-matrix", { rows }).then(unwrap),

  lookup: (q: string, country?: string | null) =>
    api.get("/laundry/lookup", { params: { q, country: country || undefined } }).then(unwrap),
  customerSummary: (id: number) => api.get(`/laundry/customers/${id}/summary`).then(unwrap),

  preview: (body: LaundryOrderBody) => api.post("/laundry/orders/preview", body).then(unwrap),
  confirm: (body: LaundryOrderBody) => api.post("/laundry/orders", body).then(unwrap),
  orders: (params: Record<string, unknown>) => api.get("/laundry/orders", { params }).then(unwrap),
  order: (id: number) => api.get(`/laundry/orders/${id}`).then(unwrap),
  orderByKey: (key: string) => api.get(`/laundry/orders/by-key/${encodeURIComponent(key)}`).then(unwrap),
  patchOrder: (id: number, body: LaundryAny) => api.patch(`/laundry/orders/${id}`, body).then(unwrap),
  // Change items before billing, only while no money is on the order. preview: new totals, nothing saved.
  changeItems: (id: number, body: LaundryAny) => api.post(`/laundry/orders/${id}/items`, body).then(unwrap),
  ready: (id: number, garmentIds: number[] | "all", version?: number) =>
    api.post(`/laundry/orders/${id}/ready`, { garment_ids: garmentIds, version }).then(unwrap),
  unready: (id: number, garmentIds: number[], reason: string, version?: number) =>
    api.post(`/laundry/orders/${id}/unready`, { garment_ids: garmentIds, reason, version }).then(unwrap),
  scan: (tagCode: string) => api.post("/laundry/garments/scan", { tag_code: tagCode, action: "ready" }).then(unwrap),
  // money: what happens to money already paid -- "payment" (paid back through a Payment voucher in `refund`'s
  // method) or "credit" (kept on the customer's account). "refund" is the legacy reversal.
  cancel: (id: number, reason: string, key: string, money: "payment" | "credit" | "refund" = "refund",
    refund?: { method: string; bank_id: number | null }, payLater = false) =>
    api.post(`/laundry/orders/${id}/cancel`, { reason, idempotency_key: key, money, refund, pay_later: payLater }).then(unwrap),
  // Pay the refund of a cancelled order (a Payment voucher). The amount is fixed by the cancellation.
  refundOrder: (id: number, body: { method: string; bank_id: number | null; voucher_date: string; narration: string }) =>
    api.post(`/laundry/orders/${id}/refund`, body).then(unwrap),
  // Pay a return or compensation refund that failed, or whose Payment voucher was cancelled.
  payWaitingRefund: (id: number, body: { refund_id: string; method: string; bank_id: number | null; voucher_date: string; narration: string }) =>
    api.post(`/laundry/orders/${id}/pay-refund`, body).then(unwrap),
  // Delivered items brought back or damaged: re-wash, or compensation kept as credit / paid back.
  returnItems: (id: number, body: {
    idempotency_key: string; mode: "rewash" | "credit" | "refund" | "return"; how?: "refund" | "credit"; reason: string; garment_ids: number[];
    amount?: number; method?: string; bank_id?: number | null; voucher_date?: string; version?: number;
  }) => api.post(`/laundry/orders/${id}/return`, body).then(unwrap),
  // Pay customer account credit back through a Payment voucher.
  refundCredit: (customerId: number, body: { idempotency_key: string; amount: number; method: string; bank_id: number | null }) =>
    api.post(`/laundry/customers/${customerId}/refund-credit`, body).then(unwrap),
  printPayload: (id: number, kind: "all" | "receipt" | "tags", garmentIds?: number[]) =>
    api.get(`/laundry/orders/${id}/print`, {
      params: { kind, garment_ids: garmentIds?.length ? garmentIds.join(",") : undefined },
    }).then(unwrap),
  printEvent: (id: number, body: { kind: "receipt" | "tags" | "slip" | "invoice"; result: "printed" | "failed" | "browser"; garment_ids?: number[]; reprint?: boolean }) =>
    api.post(`/laundry/orders/${id}/print-events`, body).then(unwrap).catch(() => null),
  readyMessage: (id: number) => api.get(`/laundry/orders/${id}/ready-message`).then(unwrap),
  handover: (id: number, body: LaundryAny) => api.post(`/laundry/orders/${id}/handover`, body).then(unwrap),
  payment: (id: number, body: LaundryAny) => api.post(`/laundry/orders/${id}/payments`, body).then(unwrap),

  // Billing page (fully ready orders only) and the customer invoice (read only).
  billingList: (params: Record<string, unknown>) => api.get("/laundry/billing", { params }).then(unwrap),
  billingView: (id: number) => api.get(`/laundry/billing/${id}`).then(unwrap),
  bill: (id: number, body: LaundryAny) => api.post(`/laundry/billing/${id}`, body).then(unwrap),
  invoice: (id: number) => api.get(`/laundry/orders/${id}/invoice`).then(unwrap),

  // Pickup & delivery
  logistics: (id: number, body: LaundryAny) => api.post(`/laundry/orders/${id}/logistics`, body).then(unwrap),
  staff: () => api.get("/laundry/staff").then(unwrap),
  branches: () => api.get("/laundry/branches").then(unwrap),

  // Offers
  offers: (includeArchived = false) => api.get("/laundry/offers", { params: { include_archived: includeArchived } }).then(unwrap),
  saveOffer: (body: LaundryAny, id?: number) =>
    (id ? api.put(`/laundry/offers/${id}`, body) : api.post("/laundry/offers", body)).then(unwrap),
  offerStatus: (id: number, isActive: boolean) => api.post(`/laundry/offers/${id}/status`, { is_active: isActive }).then(unwrap),
  removeOffer: (id: number) => api.delete(`/laundry/offers/${id}`).then((r) => r.data),
  eligibleOffers: (body: LaundryOrderBody) => api.post("/laundry/offers/eligible", body).then(unwrap),

  dashboard: (branchId?: number | null, days: 7 | 30 = 7) =>
    api.get("/laundry/dashboard", { params: { branch_id: branchId || undefined, days } }).then(unwrap),
  report: (name: string, params: Record<string, unknown>) => api.get(`/laundry/reports/${name}`, { params }).then(unwrap),
};

export function newRequestKey(prefix = "lo"): string {
  const random = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().replace(/-/g, "")
    : `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 18)}`;
  return `${prefix}-${random}`.slice(0, 64);
}
