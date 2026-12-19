// D-02 (2026-11-30): warn -- never block -- when a sale takes the customer above their credit limit.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { creditLimitWarning, newUnpaidCredit } from "./creditLimitWarning";
import type { CustomerLedgerBalance } from "../../components/Billing/useCustomers";

const ready = (amount: number, creditLimit?: number): CustomerLedgerBalance =>
  ({ customerId: 7, status: "ready", amount, creditLimit });

describe("newUnpaidCredit", () => {
  it("is the whole total for a single CREDIT sale (any case)", () => {
    expect(newUnpaidCredit("CREDIT", [], 450)).toBe(450);
    expect(newUnpaidCredit("credit", undefined, 450)).toBe(450);
  });

  it("is zero for cash, bank or other single-mode sales", () => {
    for (const mode of ["CASH", "BANK", "UPI", "CARD", undefined]) expect(newUnpaidCredit(mode, [], 450)).toBe(0);
  });

  it("adds only the new CREDIT splits, not splits settled from existing ledger credit", () => {
    const splits = [
      { id: 1, mode: "CASH", amount: 200 },
      { id: 2, mode: "CREDIT", amount: 300 },
      { id: 3, mode: "Credit", amount: 50 },
      { id: 4, mode: "CREDIT", amount: 100, uses_existing_ledger_credit: true },
    ];
    expect(newUnpaidCredit("MULTIPLE", splits, 650)).toBe(350);
  });
});

describe("creditLimitWarning", () => {
  it("says nothing when the customer has no credit limit (blank or 0)", () => {
    for (const limit of [undefined, 0, -5]) {
      expect(creditLimitWarning({ creditLimit: limit, balance: ready(5000), newCredit: 9000, currency: "QAR" })).toBeNull();
    }
  });

  it("says nothing for a sale that adds no unpaid credit", () => {
    expect(creditLimitWarning({ creditLimit: 1000, balance: ready(5000), newCredit: 0, currency: "QAR" })).toBeNull();
  });

  it("warns when outstanding plus this sale's credit exceeds the limit", () => {
    const text = creditLimitWarning({ creditLimit: 1000, balance: ready(800), newCredit: 300, currency: "QAR" });
    expect(text).toContain("Credit limit exceeded");
    expect(text).toContain("QAR 800.00");
    expect(text).toContain("QAR 300.00");
    expect(text).toContain("QAR 1,100.00");
    expect(text).toContain("QAR 1,000.00");
    expect(text).toContain("can still save");
  });

  it("does not warn at exactly the limit", () => {
    expect(creditLimitWarning({ creditLimit: 1000, balance: ready(700), newCredit: 300, currency: "QAR" })).toBeNull();
  });

  it("counts a customer advance (Cr balance) as no outstanding", () => {
    expect(creditLimitWarning({ creditLimit: 1000, balance: ready(-500), newCredit: 900, currency: "QAR" })).toBeNull();
    expect(creditLimitWarning({ creditLimit: 1000, balance: ready(-500), newCredit: 1200, currency: "QAR" })).toContain("QAR 1,200.00");
  });

  it("waits while the balance is loading, and falls back to this sale alone if the balance is unavailable", () => {
    const loading: CustomerLedgerBalance = { customerId: 7, status: "loading" };
    expect(creditLimitWarning({ creditLimit: 1000, balance: loading, newCredit: 5000, currency: "QAR" })).toBeNull();
    const failed: CustomerLedgerBalance = { customerId: 7, status: "error" };
    expect(creditLimitWarning({ creditLimit: 1000, balance: failed, newCredit: 900, currency: "QAR" })).toBeNull();
    expect(creditLimitWarning({ creditLimit: 1000, balance: failed, newCredit: 1500, currency: "QAR" })).toContain("QAR 1,500.00");
  });
});

describe("Sales Invoice page wiring", () => {
  const src = readFileSync(resolve(__dirname, "billingPage.tsx"), "utf8");

  it("is display-only: the warning never gates save, confirm or validation", () => {
    // Computed once, rendered once -- and referenced nowhere else (no toast.error, no early return).
    expect(src.match(/\bcreditWarning\b/g)).toHaveLength(3);
    expect(src).toContain("const creditWarning =");
    expect(src).toContain("{creditWarning && (");
    expect(src).toContain("{creditWarning}");
    expect(src.match(/creditLimitWarning\(/g)).toHaveLength(1);
  });

  it("uses the saved limit, the loaded balance and this sale's new unpaid credit", () => {
    expect(src).toContain("creditLimit: customerBalance.creditLimit");
    expect(src).toContain("balance: customerBalance");
    expect(src).toContain("newUnpaidCredit(formState.payment_method, formState.payments, grandTotal)");
  });
});
