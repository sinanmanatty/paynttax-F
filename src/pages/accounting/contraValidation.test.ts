import { describe, expect, it } from "vitest";
import { contraSignature, validateContraRows } from "./contraValidation";

const dr = (ledgerId: number | null, amount: number) =>
  ({ type: "Debit" as const, ledgerId, debitAmount: amount, creditAmount: 0 });
const cr = (ledgerId: number | null, amount: number) =>
  ({ type: "Credit" as const, ledgerId, debitAmount: 0, creditAmount: amount });

describe("validateContraRows", () => {
  it("accepts a balanced two-row transfer", () => {
    expect(validateContraRows([dr(1, 100), cr(2, 100)])).toBeNull();
  });
  it("accepts balanced multi-row entries", () => {
    expect(validateContraRows([dr(1, 60.1), dr(2, 39.9), cr(3, 100)])).toBeNull();
  });
  it("ignores an untouched blank row", () => {
    expect(validateContraRows([dr(1, 5), cr(2, 5), dr(null, 0)])).toBeNull();
  });
  it("needs both a debit and a credit", () => {
    expect(validateContraRows([dr(1, 5)])).toMatch(/at least one debit and one credit/);
  });
  it("rejects unbalanced totals", () => {
    expect(validateContraRows([dr(1, 5), cr(2, 4)])).toMatch(/must equal/);
  });
  it("rejects the same account on both sides", () => {
    expect(validateContraRows([dr(1, 5), cr(1, 5)])).toMatch(/same account/);
  });
  it("rejects an amount without an account and an account without an amount", () => {
    expect(validateContraRows([dr(null, 5), cr(2, 5)])).toMatch(/Choose a Cash\/Bank account/);
    expect(validateContraRows([dr(1, 0), cr(2, 5)])).toMatch(/positive amount/);
  });
  it("rejects negatives and more than 2 decimals", () => {
    expect(validateContraRows([dr(1, -5), cr(2, -5)])).toMatch(/positive amount/);
    expect(validateContraRows([dr(1, 5.001), cr(2, 5.001)])).toMatch(/2 decimal/);
  });
  it("is float-safe: 0.1 + 0.2 balances against 0.3", () => {
    expect(validateContraRows([dr(1, 0.1), dr(2, 0.2), cr(3, 0.3)])).toBeNull();
  });
});

describe("contraSignature", () => {
  const base = { voucher_date: "2026-10-20T00:00:00", lines: [
    { debit_credit: "Debit", ledger_id: 1, debit_amount: 5, credit_amount: 0 },
    { debit_credit: "Credit", ledger_id: 2, debit_amount: 0, credit_amount: 5 },
  ] };
  it("is stable for an identical retry and changes on any edit", () => {
    expect(contraSignature(base)).toBe(contraSignature(structuredClone(base)));
    const edited = structuredClone(base); edited.lines[0].debit_amount = 6;
    expect(contraSignature(edited)).not.toBe(contraSignature(base));
  });
});
