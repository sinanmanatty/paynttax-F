import api from "../../api/api";

// POS-CHARGES-01 Batch A -- order-level additional charges (V2).
// Every endpoint is 404 unless the tenant's pos_settings.charges_v2_enabled
// is true (default false). The server owns all amounts/taxes/versions; the
// client only sends the expected_version it last saw (409 on mismatch).

export type PosOrderMode = "dine_in" | "takeaway" | "delivery" | "online";

// income: the restaurant keeps the charge. liability: it collects it for someone else and pays it on (a municipality or
// tourism fee), so it is no part of sales.
export type ChargeTreatment = "income" | "liability";

// A fixed amount, or a percentage of the food and drinks of the bill without tax, before or after its discounts.
export type ChargeCalculation = "fixed" | "percent";
export type ChargeBasis = "after_discount" | "before_discount";

export type PosOrderCharge = {
  id: number;
  charge_type_id: number;
  kind: string;
  name: string;
  description: string | null;
  // Of a percentage: what it comes to for the food sent and not billed yet. The till works out its own (orderCharges.ts).
  amount: string;
  calculation: ChargeCalculation;
  percent: string | null;
  basis: ChargeBasis;
  tax_id: number | null;
  tax_exempt: boolean;
  tax_rate: string | null;
  tax_inclusive?: boolean;
  accounting_treatment: ChargeTreatment;
  revenue_ledger_id: number | null;
  source: "auto" | "manual";
  // billed: a percentage that is on a bill. The rest of the order carries on with an active one.
  status: "active" | "voided" | "billed";
  billed?: boolean;
  // Taken off by a person, or its amount changed for this order.
  removed?: boolean;
  edited?: boolean;
};

export type PosOrder = {
  id: number;
  branch_id: number | null;
  order_mode: PosOrderMode;
  table_id: number | null;
  table_no: string | null;
  // draft = being prepared, nothing sent to the kitchen yet (may hold charges);
  // open = at least one KOT round linked.
  status: "draft" | "open" | "settled" | "cancelled";
  version: number;
  invoice_id?: number | null;
  invoice_ids?: number[];
  charges: PosOrderCharge[];
  // Sum of entered charge amounts BEFORE charge tax -- not a payable total.
  charges_total: string;
  charges_tax_status: "computed_at_settlement";
  settlement_available: boolean;
  // Quick-add suggestions for the current mode (display only, never billed).
  suggested_charges: { charge_type_id: number; code: string; name: string; kind: string; amount: string; percent: string | null }[];
};

export type PosChargeType = {
  id: number;
  code: string;
  name: string;
  kind: string;
  default_amount: string;
  tax_id: number | null;
  tax_exempt: boolean;
  accounting_treatment: ChargeTreatment;
  revenue_ledger_id: number | null;
  // null for waiters, and when no ledger is set.
  ledger_name: string | null;
  calculation: ChargeCalculation;
  percent: string | null;
  basis: ChargeBasis;
  // As set up: the order modes of the charge, whether the server adds it to them by itself, and where ([] = every branch).
  auto_apply_modes: PosOrderMode[];
  auto_apply: boolean;
  branch_ids: number[];
  // For this till: the modes on which it offers the charge, and those on which an order gets it by itself.
  suggest_modes: PosOrderMode[];
  auto_modes: PosOrderMode[];
  is_active: boolean;
  configured: boolean;
  // Display-only description of the configured tax treatment.
  tax_label: string | null;
  tax_rate: string | null;
  tax_inclusive: boolean | null;
};

const unwrap = <T,>(res: { data?: unknown }): T => {
  const body = res?.data as { data?: unknown } | undefined;
  return (body?.data ?? body) as T;
};

export const createPosOrder = async (data: {
  order_mode: PosOrderMode;
  table_id?: number | null;
  table_no?: string | null;
}) => unwrap<PosOrder>(await api.post("/pos-orders", data));

export const getPosOrder = async (id: number) => unwrap<PosOrder>(await api.get(`/pos-orders/${id}`));

export const changePosOrderMode = async (id: number, order_mode: PosOrderMode, expected_version: number) =>
  unwrap<PosOrder>(await api.post(`/pos-orders/${id}/mode`, { order_mode, expected_version }));

export const addPosCharge = async (
  id: number,
  charge_type_id: number,
  expected_version: number,
  amount?: string,
  description?: string,
) => unwrap<PosOrder>(await api.post(`/pos-orders/${id}/charges`, { charge_type_id, amount, description, expected_version }));

export const updatePosCharge = async (
  id: number,
  chargeId: number,
  amount: string,
  expected_version: number,
  description?: string,
) => unwrap<PosOrder>(await api.put(`/pos-orders/${id}/charges/${chargeId}`, { amount, description, expected_version }));

export const voidPosCharge = async (id: number, chargeId: number, expected_version: number, reason?: string) =>
  unwrap<PosOrder>(await api.post(`/pos-orders/${id}/charges/${chargeId}/void`, { expected_version, reason }));

// Abandon a draft (never sent to the kitchen): server voids its charges.
// Idempotent on the server; open/settled orders are refused (409).
export const discardPosOrder = async (id: number, expected_version: number) =>
  unwrap<PosOrder>(await api.post(`/pos-orders/${id}/discard`, { expected_version }));

export const listPosChargeTypes = async () => unwrap<PosChargeType[]>(await api.get("/pos-charge-types"));

export type PosChargeTypeSave = {
  code?: string;
  name?: string;
  kind?: "packaging" | "delivery" | "other";
  default_amount?: string;
  tax_id?: number | null;
  tax_exempt?: boolean;
  accounting_treatment?: ChargeTreatment;
  revenue_ledger_id?: number | null;
  calculation?: ChargeCalculation;
  percent?: string;
  basis?: ChargeBasis;
  auto_apply_modes?: PosOrderMode[];
  auto_apply?: boolean;
  branch_ids?: number[];
  is_active?: boolean;
};

export const createPosChargeType = async (data: PosChargeTypeSave) =>
  unwrap<PosChargeType>(await api.post("/pos-charge-types", data));

export const updatePosChargeType = async (id: number, data: PosChargeTypeSave) =>
  unwrap<PosChargeType>(await api.put(`/pos-charge-types/${id}`, data));

export type PosOrderSettle = {
  expected_version?: number;
  customer_id?: number | null;
  customer_name?: string | null;
  payment_method?: string | null;
  bank_id?: number | null;
  payments?: { mode: string; amount: number; bank_id?: number | null }[] | null;
  discount_amount?: number | null;
  adjustment_amount?: number | null;
  // POS/KOT: server applies the company Round Off and ignores adjustment_amount.
  auto_round_off?: boolean;
  tax_mode?: string | null;
  narration?: string | null;
  order_meta_json?: Record<string, unknown> | null;
  source_ids?: number[] | null;
  items?: Record<string, unknown>[] | null;
  kot_items?: { id: number; billed_qty: number }[] | null;
  shift_id?: number | null;
  phone?: string | null;
  employee_id?: number | null;
  invoice?: Record<string, unknown> | null;
  /** UOM v3 S6: reserved settle key, sent only when minimum-price approvals are bound to this bill. */
  idempotency_key?: string;
};

export type PosOrderSettleResult = {
  order: PosOrder;
  invoice: any;
};

export const settlePosOrder = async (id: number, data: PosOrderSettle) =>
  unwrap<PosOrderSettleResult>(await api.post(`/pos-orders/${id}/settle`, data));
