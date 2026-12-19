import { numberLocale } from "./currency";
import { currencyDecimals, moneyDigits } from "./money";

// Revenue from the platform reports (/super_admin/report, /admin/report)
// comes per currency: { "INR": 1200.5, "AED": 300 }. Companies bill in their
// own currency, so amounts are shown side by side, never added together.
export type CurrencyTotals = Record<string, number>;

const formatAmount = (amount: number, code: string) =>
  amount.toLocaleString(numberLocale(code), moneyDigits(currencyDecimals(code)));

export function mergeCurrencyTotals(
  list: Array<CurrencyTotals | null | undefined>,
): CurrencyTotals {
  const merged: CurrencyTotals = {};
  for (const totals of list) {
    for (const [code, amount] of Object.entries(totals ?? {})) {
      merged[code] = (merged[code] ?? 0) + (Number(amount) || 0);
    }
  }
  return merged;
}

// "INR 1,200.50 · AED 300.00"; "0.00" when nothing was invoiced.
export function formatCurrencyTotals(totals: CurrencyTotals | null | undefined): string {
  const entries = Object.entries(totals ?? {}).sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) return formatAmount(0, "");
  return entries
    .map(([code, amount]) => `${code} ${formatAmount(Number(amount) || 0, code)}`)
    .join(" · ");
}
