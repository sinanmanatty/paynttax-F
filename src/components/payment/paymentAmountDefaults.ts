import { currencyDecimals } from "../../utils/money";
export function remainingPaymentAmount(
  saleTotal: number,
  payments: ReadonlyArray<{ amount: number }>,
): number {
  const allocated = payments.reduce((sum, payment) => sum + payment.amount, 0);
  return Number((saleTotal - allocated).toFixed(currencyDecimals()));
}

export function defaultPaymentAmount(remaining: number): string {
  return remaining > 0 ? remaining.toFixed(currencyDecimals()) : "";
}
