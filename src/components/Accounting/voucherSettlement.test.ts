import { describe, expect, it } from "vitest";

import { defaultSettlementBank, isBankChoiceMode, resolveVoucherSettlement } from "./voucherSettlement";

const ICICI = { id: 301, name: "ICICI", is_primary: true, payment_eligible: true };
const HDFC = { id: 300, name: "HDFC", is_primary: false, payment_eligible: true };
const OFF = { id: 302, name: "Closed Bank", is_primary: false, payment_eligible: false };
const BANKS = [ICICI, HDFC, OFF];

const LEDGERS = [
  { id: 1, ledger_name: "CASH", ledger_code: "CASH", admin_id: null, is_system: true },
  { id: 20, ledger_name: "UPI", admin_id: 7, list_in_payment_mode: true, status: "Active" },
  { id: 21, ledger_name: "CARD", admin_id: 7, list_in_payment_mode: true, status: "Active" },
  { id: 22, ledger_name: "PayTM", admin_id: 7, list_in_payment_mode: true, status: "Active" },
  { id: 23, ledger_name: "NEFT", admin_id: null, is_system: true, list_in_payment_mode: true },
  { id: 24, ledger_name: "NEFT", admin_id: 7, list_in_payment_mode: true },
  { id: 25, ledger_name: "Old Wallet", admin_id: 7, list_in_payment_mode: true, status: "Suspended" },
  { id: 26, ledger_name: "Not A Mode", admin_id: 7, list_in_payment_mode: false },
  { id: 30, ledger_name: "HDFC", admin_id: 7, list_in_payment_mode: true, bank_id: 300 },
  { id: 31, ledger_name: "ICICI", admin_id: 7, list_in_payment_mode: true, bank_id: 301 },
  { id: 32, ledger_name: "Closed Bank", admin_id: 7, list_in_payment_mode: false, bank_id: 302 },
];

const resolve = (mode: string, selectedBankId: number | null = null, banks = BANKS, ledgers = LEDGERS) =>
  resolveVoucherSettlement({ mode, banks, ledgers, selectedBankId });

describe("resolveVoucherSettlement", () => {
  it("CASH -> CASH ledger, no bank", () => {
    expect(resolve("CASH")).toMatchObject({ kind: "cash", ledgerId: 1, bankId: null, error: null });
  });

  it("BANK and CHEQUE default to the primary eligible bank's own ledger", () => {
    for (const mode of ["BANK", "CHEQUE"]) {
      expect(resolve(mode)).toMatchObject({ kind: "bank", ledgerId: 31, ledgerName: "ICICI", bankId: 301, error: null });
    }
  });

  it("BANK / CHEQUE use the bank picked for the voucher, never the primary", () => {
    expect(resolve("BANK", 300)).toMatchObject({ ledgerId: 30, bankId: 300 });
    expect(resolve("CHEQUE", 300)).toMatchObject({ ledgerId: 30, bankId: 300 });
  });

  it("an ineligible or unknown picked bank is an error, not a fallback", () => {
    expect(resolve("BANK", 302)).toMatchObject({ kind: "unresolved", ledgerId: null, bankId: null });
    expect(resolve("CHEQUE", 999).error).toMatch(/not available/);
  });

  it("CHEQUE with no eligible bank is an error, never CASH", () => {
    const r = resolve("CHEQUE", null, [OFF]);
    expect(r).toMatchObject({ kind: "unresolved", ledgerId: null, bankId: null });
    expect(r.error).toMatch(/Select an eligible bank for CHEQUE/);
  });

  it("several eligible banks and no primary -> must pick (no arbitrary default)", () => {
    const banks = [{ ...ICICI, is_primary: false }, HDFC];
    expect(defaultSettlementBank(banks)).toBeUndefined();
    expect(resolve("BANK", null, banks).kind).toBe("unresolved");
    expect(resolve("BANK", 300, banks)).toMatchObject({ ledgerId: 30, bankId: 300 });
  });

  it("bank-name mode HDFC -> HDFC ledger + HDFC bank_id (no primary substitution)", () => {
    expect(resolve("HDFC")).toMatchObject({ kind: "bank", ledgerId: 30, bankId: 300, error: null });
  });

  it("electronic / custom modes -> their own payment-mode ledger, bank_id null", () => {
    expect(resolve("UPI")).toMatchObject({ kind: "ledger", ledgerId: 20, bankId: null });
    expect(resolve("CARD")).toMatchObject({ kind: "ledger", ledgerId: 21, bankId: null });
    expect(resolve("PayTM")).toMatchObject({ kind: "ledger", ledgerId: 22, bankId: null });
  });

  it("tenant-owned payment-mode ledger wins over the shared system one", () => {
    expect(resolve("NEFT")).toMatchObject({ ledgerId: 24 });
  });

  it("ambiguous, suspended, non-payment-mode and unknown modes fail closed", () => {
    const dup = [...LEDGERS, { id: 40, ledger_name: "UPI", admin_id: 7, list_in_payment_mode: true }];
    expect(resolve("UPI", null, BANKS, dup).error).toMatch(/More than one/);
    expect(resolve("Old Wallet").kind).toBe("unresolved");
    expect(resolve("Not A Mode").kind).toBe("unresolved");
    expect(resolve("GOOGLE PAY")).toMatchObject({ kind: "unresolved", ledgerId: null, bankId: null });
  });

  it("only BANK and CHEQUE show the bank picker", () => {
    expect(["BANK", "bank", "CHEQUE"].every(isBankChoiceMode)).toBe(true);
    expect(["CASH", "UPI", "CARD", "GOOGLE PAY", "NEFT", "RTGS", "IMPS", "ONLINE", "HDFC", "PayTM"].some(isBankChoiceMode)).toBe(false);
  });
});
