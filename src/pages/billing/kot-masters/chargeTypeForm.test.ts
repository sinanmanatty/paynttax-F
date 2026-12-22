import { describe, expect, it } from "vitest";
import { buildChargeTypePayload, emptyChargeTypeForm, formFromChargeType, validateChargeTypeForm } from "./chargeTypeForm";
import type { PosChargeType } from "../../../services/billing/posOrderService";

const ct = (over: Partial<PosChargeType> = {}): PosChargeType => ({
  id: 1, code: "PACKAGING", name: "Packaging", kind: "packaging", default_amount: "10.00",
  tax_id: 5, tax_exempt: false, revenue_ledger_id: 9, auto_apply_modes: ["takeaway"], suggest_modes: ["takeaway"],
  is_active: true, configured: true, tax_label: "GST 5%", tax_rate: "5", tax_inclusive: false, ...over,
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
});

describe("validateChargeTypeForm", () => {
  it("requires code on new and name always", () => {
    expect(validateChargeTypeForm(emptyChargeTypeForm(), true)).toMatch(/Code/);
    expect(validateChargeTypeForm({ ...emptyChargeTypeForm(), code: "A" }, true)).toMatch(/Name/);
  });
  it("rejects negative amount", () => {
    expect(validateChargeTypeForm({ ...emptyChargeTypeForm(), code: "A", name: "A", default_amount: "-1" }, true)).toMatch(/0 or more/);
  });
  it("accepts valid", () => {
    expect(validateChargeTypeForm({ ...emptyChargeTypeForm(), code: "A", name: "A" }, true)).toBe("");
  });
  it("packaging and delivery need a positive amount, other does not", () => {
    const base = { ...emptyChargeTypeForm(), code: "A", name: "A" };
    expect(validateChargeTypeForm({ ...base, kind: "packaging", default_amount: "" }, true)).toMatch(/above 0/);
    expect(validateChargeTypeForm({ ...base, kind: "delivery", default_amount: "0" }, true)).toMatch(/above 0/);
    expect(validateChargeTypeForm({ ...base, kind: "packaging", default_amount: "10" }, true)).toBe("");
  });
});
