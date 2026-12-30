import { describe, expect, it } from "vitest";
import { buildChargeTypePayload, emptyChargeTypeForm, formFromChargeType, validateChargeTypeForm, activationErrorText, taxText, unreadyChargeNames, withTreatment } from "./chargeTypeForm";
import type { PosChargeType } from "../../../services/billing/posOrderService";

const ct = (over: Partial<PosChargeType> = {}): PosChargeType => ({
  id: 1, code: "PACKAGING", name: "Packaging", kind: "packaging", default_amount: "10.00", calculation: "fixed", percent: null, basis: "after_discount",
  tax_id: 5, tax_exempt: false, accounting_treatment: "income", revenue_ledger_id: 9, ledger_name: "Packaging Income", auto_apply_modes: ["takeaway"],
  auto_apply: false, branch_ids: [], suggest_modes: [], auto_modes: [],
  is_active: true, configured: true, tax_label: "GST 5%", tax_rate: "5", tax_inclusive: false, ...over,
});

describe("taxText", () => {
  it("adds the rate only when the name does not say it", () => {
    expect(taxText("GST 5%", "5.0")).toBe("GST 5%");
    expect(taxText("GST 2.5 %", "2.50")).toBe("GST 2.5 %");
    expect(taxText("VAT", "5.0")).toBe("VAT · 5%");
    expect(taxText("GST 15%", "5")).toBe("GST 15% · 5%");
    expect(taxText("Zero rated", 0)).toBe("Zero rated · 0%");
    expect(taxText("VAT", null)).toBe("VAT");
  });
});

describe("buildChargeTypePayload", () => {
  it("tax -> exempt sends tax_id null and tax_exempt true", () => {
    const f = { ...formFromChargeType(ct()), tax: "exempt" as const };
    const p = buildChargeTypePayload(f, false);
    expect(p.tax_id).toBeNull();
    expect(p.tax_exempt).toBe(true);
  });
  it("exempt -> tax sends tax_exempt false and the tax id", () => {
    const f = { ...formFromChargeType(ct({ tax_id: null, tax_exempt: true })), tax: "tax:7" as const };
    const p = buildChargeTypePayload(f, false);
    expect(p.tax_id).toBe(7);
    expect(p.tax_exempt).toBe(false);
  });
  it("unset tax sends neither", () => {
    const p = buildChargeTypePayload({ ...emptyChargeTypeForm(), name: "X", code: "x" }, true);
    expect(p.tax_id).toBeNull();
    expect(p.tax_exempt).toBe(false);
    expect(p.code).toBe("X");
  });
  it("edit does not send code", () => {
    expect(buildChargeTypePayload(formFromChargeType(ct()), false).code).toBeUndefined();
  });
  it("never sends a zero or blank amount (backend 422), sends a positive one", () => {
    const f = { ...emptyChargeTypeForm(), code: "X", name: "X" };
    expect(buildChargeTypePayload({ ...f, default_amount: "" }, true).default_amount).toBeUndefined();
    expect(buildChargeTypePayload({ ...f, default_amount: "0" }, true).default_amount).toBeUndefined();
    expect(buildChargeTypePayload({ ...f, default_amount: "12.5" }, true).default_amount).toBe("12.5");
  });
  it("maps ledger and modes", () => {
    const p = buildChargeTypePayload(formFromChargeType(ct()), false);
    expect(p.revenue_ledger_id).toBe(9);
    expect(p.auto_apply_modes).toEqual(["takeaway"]);
  });
  it("always sends whose money it is, and drops the ledger of the other side", () => {
    const f = formFromChargeType(ct());
    expect(buildChargeTypePayload(f, false).accounting_treatment).toBe("income");
    expect(withTreatment(f, "income")).toBe(f);
    expect(buildChargeTypePayload(withTreatment(f, "liability"), false)).toMatchObject({ accounting_treatment: "liability", revenue_ledger_id: null });
  });
});

describe("a percentage, and a charge added by itself", () => {
  const service = ct({ kind: "other", name: "Service Charge", default_amount: "0.00", calculation: "percent", percent: "12.5", basis: "before_discount",
    auto_apply: true, auto_apply_modes: ["dine_in"], branch_ids: [4] });

  it("opens and saves the rule as it is, and never sends an amount with a percentage", () => {
    const payload = buildChargeTypePayload(formFromChargeType(service), false);
    expect(payload).toMatchObject({ calculation: "percent", percent: "12.5", basis: "before_discount", auto_apply: true, auto_apply_modes: ["dine_in"], branch_ids: [4] });
    expect(payload.default_amount).toBeUndefined();
    expect(buildChargeTypePayload({ ...formFromChargeType(service), default_amount: "6" }, false).default_amount).toBeUndefined();
  });

  it("back to a fixed amount added by staff leaves no rate and no branches behind", () => {
    const payload = buildChargeTypePayload({ ...formFromChargeType(service), calculation: "fixed", default_amount: "6", automatic: false }, false);
    expect(payload).toMatchObject({ calculation: "fixed", default_amount: "6", auto_apply: false, branch_ids: [] });
    expect(payload.percent).toBeUndefined();
  });

  it.each(["", "0", "-1", "100.001", "1.2345", "abc", "1e1"])("refuses %o as a percentage", (percent) => {
    expect(validateChargeTypeForm({ ...formFromChargeType(service), percent }, false)).toMatch(/percentage above 0/);
  });

  it("needs orders, and an amount or a percentage, to add a charge by itself", () => {
    const form = formFromChargeType(service);
    expect(validateChargeTypeForm(form, false)).toBe("");
    expect(validateChargeTypeForm({ ...form, percent: "100" }, false)).toBe("");
    expect(validateChargeTypeForm({ ...form, modes: [] }, false)).toMatch(/Choose the orders/);
    expect(validateChargeTypeForm({ ...form, calculation: "fixed", default_amount: "0.00" }, false)).toMatch(/added by itself needs an amount/);
    expect(validateChargeTypeForm({ ...form, kind: "delivery" }, false)).toBe("");              // 12.5% needs no amount
  });
});

describe("validateChargeTypeForm", () => {
  it("requires code on new and name always", () => {
    expect(validateChargeTypeForm(emptyChargeTypeForm(), true)).toMatch(/Code/);
    expect(validateChargeTypeForm({ ...emptyChargeTypeForm(), code: "A" }, true)).toMatch(/Name/);
  });
  it("never chooses income or liability by itself", () => {
    const named = { ...emptyChargeTypeForm(), code: "A", name: "Municipality Fee" };
    expect(named.treatment).toBe("");
    expect(validateChargeTypeForm(named, true)).toMatch(/whose money/);
    expect(validateChargeTypeForm({ ...named, treatment: "liability" }, true)).toBe("");
  });
  it("rejects negative amount", () => {
    expect(validateChargeTypeForm({ ...emptyChargeTypeForm(), code: "A", name: "A", default_amount: "-1" }, true)).toMatch(/0 or more/);
  });
  it("accepts valid", () => {
    expect(validateChargeTypeForm({ ...emptyChargeTypeForm(), code: "A", name: "A", treatment: "income" }, true)).toBe("");
  });
  it("packaging and delivery need a positive amount, other does not", () => {
    const base = { ...emptyChargeTypeForm(), code: "A", name: "A", treatment: "income" as const };
    expect(validateChargeTypeForm({ ...base, kind: "packaging", default_amount: "" }, true)).toMatch(/above 0/);
    expect(validateChargeTypeForm({ ...base, kind: "delivery", default_amount: "0" }, true)).toMatch(/above 0/);
    expect(validateChargeTypeForm({ ...base, kind: "packaging", default_amount: "10" }, true)).toBe("");
  });
});

describe("turning charges on", () => {
  it("names only active charges that are not ready", () => {
    expect(unreadyChargeNames([ct(), ct({ name: "Delivery", configured: false }),
      ct({ name: "Old", configured: false, is_active: false })])).toEqual(["Delivery"]);
  });
  it("needs an amount for packaging and delivery, not for other charges", () => {
    expect(unreadyChargeNames([ct({ default_amount: "0.00" }),
      ct({ name: "Service", kind: "other", default_amount: "0.00" })])).toEqual(["Packaging"]);
  });
  it("a percentage is an amount, and an automatic charge needs one whatever its kind", () => {
    const zero = { default_amount: "0.00" };
    expect(unreadyChargeNames([ct({ ...zero, calculation: "percent", percent: "5" }), ct({ ...zero, name: "Cover", kind: "other", auto_apply: true })])).toEqual(["Cover"]);
  });
  it("explains a refusal", () => {
    const refusal = (detail: unknown) => ({ response: { status: 409, data: { detail } } });
    expect(activationErrorText(refusal({ code: "V2_ACTIVATION_NOT_AVAILABLE", message: "x" }))).toMatch(/support/);
    expect(activationErrorText(refusal({ code: "CHARGE_CONFIG_INCOMPLETE", message: "Configure tax" }))).toBe("Configure tax");
    expect(activationErrorText(refusal("Only the administrator"))).toBe("Only the administrator");
    expect(activationErrorText(new Error("network"))).toMatch(/Try again/);
  });
});
