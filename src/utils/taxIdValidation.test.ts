import { describe, expect, it } from "vitest";
import { gstinCheckChar, normalizeTaxId, validateTaxId } from "./taxIdValidation";

describe("taxIdValidation", () => {
  it.each(["27AAACR5055K1Z7", "07AAGFF2194N1Z1", "24AAACC1206D1ZM", "27AAPFU0939F1ZV"])("accepts GSTIN %s", (g) => {
    expect(validateTaxId("India", g).ok).toBe(true);
  });
  it("rejects bad check char, state code, structure", () => {
    expect(validateTaxId("India", "27AAACR5055K1Z8").ok).toBe(false);
    expect(validateTaxId("India", "00AAACR5055K1Z7").ok).toBe(false);
    expect(validateTaxId("India", "27AAACR5055K1Y7").ok).toBe(false);
    expect(validateTaxId("India", "abc").ok).toBe(false);
  });
  it("normalises labels, spaces, case", () => {
    expect(normalizeTaxId(" gstin : 27 aaacr-5055 k1z7 ")).toBe("27AAACR5055K1Z7");
    expect(normalizeTaxId("   ")).toBeNull();
  });
  it("UAE TRN 15 digits", () => {
    expect(validateTaxId("UAE", "100123456700003").ok).toBe(true);
    expect(validateTaxId("UAE", "10012345670000").ok).toBe(false);
  });
  it("KSA 15 digits start/end 3", () => {
    expect(validateTaxId("KSA", "300000432310003").ok).toBe(true);
    expect(validateTaxId("Saudi Arabia", "200000432310003").ok).toBe(false);
  });
  it("GSTIN is not a TRN and vice versa", () => {
    expect(validateTaxId("UAE", "27AAACR5055K1Z7").ok).toBe(false);
    expect(validateTaxId("India", "100123456700003").ok).toBe(false);
  });
  it("generic rule for other countries; blank is fine", () => {
    expect(validateTaxId("Oman", "OM1100000000").ok).toBe(true);
    expect(validateTaxId("Oman", "ab!").ok).toBe(false);
    expect(validateTaxId("India", "").ok).toBe(true);
  });
  it("check char helper", () => {
    expect(gstinCheckChar("27AAACR5055K1Z")).toBe("7");
  });
});
