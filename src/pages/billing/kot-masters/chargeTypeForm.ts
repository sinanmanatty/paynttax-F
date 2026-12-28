import type { ChargeTreatment, PosChargeType, PosChargeTypeSave, PosOrderMode } from "../../../services/billing/posOrderService";

export type TaxChoice = "" | "exempt" | `tax:${number}`;

export type ChargeTypeForm = {
  code: string;
  name: string;
  kind: "packaging" | "delivery" | "other";
  default_amount: string;
  // "" until someone says whose money it is: an accounting choice that is never made for them.
  treatment: "" | ChargeTreatment;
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
  treatment: "",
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
  treatment: ct.accounting_treatment,
  tax: ct.tax_exempt ? "exempt" : ct.tax_id != null ? (`tax:${ct.tax_id}` as TaxChoice) : "",
  revenue_ledger_id: ct.revenue_ledger_id != null ? String(ct.revenue_ledger_id) : "",
  modes: ct.suggest_modes ?? ct.auto_apply_modes ?? [],
  is_active: ct.is_active,
});

/** The other side of the books has other ledgers, so the picked one does not carry over. */
export const withTreatment = (f: ChargeTypeForm, treatment: ChargeTreatment): ChargeTypeForm =>
  treatment === f.treatment ? f : { ...f, treatment, revenue_ledger_id: "" };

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
    accounting_treatment: f.treatment || undefined,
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
  if (!f.treatment) return "Say whose money this is: yours to keep, or collected for someone else.";
  return "";
};

/** Active charges the server would refuse to switch on (amount, tax or ledger missing). */
export const unreadyChargeNames = (
  types: Pick<PosChargeType, "name" | "kind" | "default_amount" | "is_active" | "configured">[],
): string[] =>
  types
    // `configured` covers tax and ledger only; Packaging and Delivery also need an amount above 0.
    .filter((t) => t.is_active && (!t.configured || (t.kind !== "other" && !(Number(t.default_amount) > 0))))
    .map((t) => t.name);

/** Why the server refused to turn the charges on, in words an owner can act on. */
export const activationErrorText = (e: unknown): string => {
  const res = (e as { response?: { status?: number; data?: { detail?: unknown } } })?.response;
  const detail = res?.data?.detail as { code?: string; message?: string } | string | undefined;
  if (typeof detail === "string") return detail;
  if (detail?.code === "V2_ACTIVATION_NOT_AVAILABLE") return "Not available on this server yet. Contact PAYNTTAX support.";
  return detail?.message ?? "Could not turn the charges on. Try again.";
};
