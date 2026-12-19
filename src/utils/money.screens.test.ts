import { afterEach, describe, expect, it } from "vitest";
import { forceCurrencyForTests, formatMoney } from "./currency";
import { formatCurrencyTotals } from "./currencyTotals";
import { moneyDigits, moneyStep } from "./money";
import { validateContraRows } from "../pages/accounting/contraValidation";
import { splitPaymentMismatch } from "../pages/billing/invoicePaymentMapping";

const contra = (amount: number) => [
  { type: "Debit" as const, ledgerId: 1, debitAmount: amount, creditAmount: 0 },
  { type: "Credit" as const, ledgerId: 2, debitAmount: 0, creditAmount: amount },
];

afterEach(() => forceCurrencyForTests("INR"));

describe("screens follow the company currency's decimals", () => {
  it("sets input steps and display digits", () => {
    expect([0, 2, 3].map((d) => moneyStep(d))).toEqual(["1", "0.01", "0.001"]);
    expect(moneyDigits(3)).toEqual({ minimumFractionDigits: 3, maximumFractionDigits: 3 });
  });

  it("formats amounts", () => {
    expect(formatMoney(1.2345, "KWD")).toBe("1.235");
    expect(formatMoney(1234.5, "JPY")).toBe("1,235");
    expect(formatMoney(1234.5, "INR")).toBe("1,234.50");
    expect(formatCurrencyTotals({ KWD: 1.125, AED: 2 })).toBe("AED 2.00 · KWD 1.125");
  });

  it("accepts three decimals in a contra voucher only for three-decimal companies", () => {
    expect(validateContraRows(contra(1.125))).toBe("Amounts can have at most 2 decimal places");
    forceCurrencyForTests("KWD");
    expect(validateContraRows(contra(1.125))).toBeNull();
    expect(validateContraRows(contra(1.1255))).toBe("Amounts can have at most 3 decimal places");
    forceCurrencyForTests("JPY");
    expect(validateContraRows(contra(1.5))).toBe("Amounts cannot have decimals");
  });

  it("matches split payments to the smallest unit", () => {
    const split = [{ id: 1, mode: "CASH", amount: 10 }] as unknown as Parameters<typeof splitPaymentMismatch>[0];
    expect(splitPaymentMismatch(split, 10.001)).toBeNull();
    forceCurrencyForTests("KWD");
    expect(splitPaymentMismatch(split, 10.001)).toContain("must equal Grand Total");
  });
});
