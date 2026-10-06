import { describe, expect, it } from "vitest";
import { resolvePrintBankDetails } from "./printBankDetails";

const banks = [
  { id: 1, name: "Bank A", account_number: "A-111", is_primary: true },
  { id: 2, name: "Bank B", account_number: "B-222", is_primary: false },
];

describe("resolvePrintBankDetails — payment contract", () => {
  it("BANK prints the document's selected bank, not the primary", () => {
    expect(resolvePrintBankDetails(banks, "BANK", 2)?.bankName).toBe("Bank B");
  });

  it("BANK without a selected bank (legacy) keeps the primary fallback", () => {
    expect(resolvePrintBankDetails(banks, "BANK")?.bankName).toBe("Bank A");
    expect(resolvePrintBankDetails(banks, "BANK", 99)?.bankName).toBe("Bank A");
  });

  it("a legacy bank-name mode prints that bank", () => {
    expect(resolvePrintBankDetails(banks, "Bank B")?.accountNumber).toBe("B-222");
  });

  it.each(["UPI", "CARD", "GOOGLE PAY", "NEFT", "RTGS", "IMPS", "ONLINE", "Paytm Wallet", "CHEQUE"])(
    "%s (payment-mode ledger) prints no bank even with a stale bank id",
    (mode) => {
      expect(resolvePrintBankDetails(banks, mode, 2)).toBeNull();
    },
  );

  it.each(["CASH", "CREDIT", "MULTIPLE", "CREDIT_NOTE", ""])("%s prints no bank", (mode) => {
    expect(resolvePrintBankDetails(banks, mode, 2)).toBeNull();
  });
});
