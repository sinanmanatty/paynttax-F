// D-02 (2026-11-30): Sales Invoice credit-limit warning. Pure: unit-tested in creditLimitWarning.test.ts.
//
// Business rule: the customer's saved credit limit is shown as a warning only -- a sale above it can
// still be saved. A limit of 0 or blank means "no limit set" (the customer form defaults to 0).
// Exposure = the customer's current outstanding (ledger Dr balance; an advance/Cr counts as 0) plus
// the NEW unpaid credit this sale adds.
import type { CustomerLedgerBalance } from "../../components/Billing/useCustomers";
import type { InvoicePaymentSplit } from "./invoicePaymentMapping";
import { formatMoney } from "../../utils/currency";

const isCredit = (mode: string | undefined) => (mode || "").trim().toUpperCase() === "CREDIT";

/** New unpaid credit this sale adds to the customer's account: the whole total for a single-mode
 * CREDIT sale; with split payments, every CREDIT split that is not settled from existing ledger credit. */
export function newUnpaidCredit(
  paymentMethod: string | undefined,
  splits: InvoicePaymentSplit[] | undefined,
  grandTotal: number,
): number {
  if (splits && splits.length > 0) {
    return splits
      .filter((p) => isCredit(p.mode) && !p.uses_existing_ledger_credit)
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  }
  return isCredit(paymentMethod) ? Math.max(Number(grandTotal) || 0, 0) : 0;
}

/** Warning text when this sale takes the customer above their credit limit, else null. */
export function creditLimitWarning(args: {
  creditLimit?: number | null;
  balance: CustomerLedgerBalance;
  newCredit: number;
  currency?: string;
}): string | null {
  const { creditLimit, balance, newCredit } = args;
  if (!creditLimit || !(creditLimit > 0) || !(newCredit > 0)) return null;
  if (balance.status === "loading" || balance.status === "idle") return null;
  const outstanding = balance.status === "ready" && balance.amount !== undefined ? Math.max(balance.amount, 0) : 0;
  const exposure = outstanding + newCredit;
  if (exposure <= creditLimit + 0.005) return null;
  const cur = (args.currency || "").trim();
  const fmt = (n: number) => `${cur ? `${cur} ` : ""}${formatMoney(n, cur)}`;
  const known = balance.status === "ready";
  return (
    `Credit limit exceeded: ${known ? `outstanding ${fmt(outstanding)} + ` : ""}this sale's credit ${fmt(newCredit)}` +
    `${known ? ` = ${fmt(exposure)}` : ""}, above the customer's credit limit of ${fmt(creditLimit)}.` +
    " You can still save this sale."
  );
}
