import type { PosChargeType, PosChargeTypeSave, PosOrderMode } from "../../../services/billing/posOrderService";

export type TaxChoice = "" | "exempt" | `tax:${number}`;

export type ChargeTypeForm = {
  code: string;
  name: string;
  kind: "packaging" | "delivery" | "other";
  default_amount: string;
  tax: TaxChoice;
  revenue_ledger_id: string;
  modes: PosOrderMode[];
  is_active: boolean;
};

export const emptyChargeTypeForm = (): ChargeTypeForm => ({
  code: "",
  name: "",
  kind: "other",
  default_amount: "",
  tax: "",
  revenue_ledger_id: "",
  modes: [],
  is_active: true,
});

export const formFromChargeType = (ct: PosChargeType): ChargeTypeForm => ({
  code: ct.code,
  name: ct.name,
  kind: (ct.kind as ChargeTypeForm["kind"]) ?? "other",
  default_amount: ct.default_amount ?? "0",
  tax: ct.tax_exempt ? "exempt" : ct.tax_id != null ? (`tax:${ct.tax_id}` as TaxChoice) : "",
  revenue_ledger_id: ct.revenue_ledger_id != null ? String(ct.revenue_ledger_id) : "",
  modes: ct.suggest_modes ?? ct.auto_apply_modes ?? [],
  is_active: ct.is_active,
});

/**
 * Backend rejects tax_id + tax_exempt together (422), and keeps the stored tax_id when
 * tax_id is omitted. So switching Tax -> Exempt must send tax_id: null explicitly, and
 * Exempt -> Tax must send tax_exempt: false. Both fields are always sent.
 */
export const buildChargeTypePayload = (f: ChargeTypeForm, isNew: boolean): PosChargeTypeSave => {
  const payload: PosChargeTypeSave = {
    name: f.name.trim(),
    kind: f.kind,
    tax_id: f.tax.startsWith("tax:") ? Number(f.tax.slice(4)) : null,
    tax_exempt: f.tax === "exempt",
    revenue_ledger_id: f.revenue_ledger_id ? Number(f.revenue_ledger_id) : null,
    auto_apply_modes: f.modes,
    is_active: f.is_active,
  };
  // Backend rejects a zero/blank amount ("Amount must be a positive number"); leaving it out keeps
  // the stored value (0.00 on create). Packaging/Delivery still need a positive amount to be Ready.
  const amt = Number(f.default_amount);
  if (f.default_amount.trim() !== "" && Number.isFinite(amt) && amt > 0) {
    payload.default_amount = f.default_amount.trim();
  }
  if (isNew) payload.code = f.code.trim().toUpperCase();
  return payload;
};

export const validateChargeTypeForm = (f: ChargeTypeForm, isNew: boolean): string => {
  if (isNew && !f.code.trim()) return "Code is required.";
  if (!f.name.trim()) return "Name is required.";
  const amt = Number(f.default_amount);
  if (f.default_amount.trim() !== "" && (!Number.isFinite(amt) || amt < 0)) return "Amount must be 0 or more.";
  if (f.kind !== "other" && !(amt > 0)) return "Packaging and Delivery need an amount above 0.";
  return "";
};
