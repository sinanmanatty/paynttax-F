// Money rounding by the company currency's ISO 4217 decimals (0, 2 or 3).
// Mirrors the backend utils/money.py and utils/countryConfig.py currency lists.

import { currencyCode } from "./currency";

const ZERO_DECIMAL = new Set(
  "BIF CLP DJF GNF ISK JPY KMF KRW PYG RWF UGX VND VUV XAF XOF XPF".split(" "),
);
const THREE_DECIMAL = new Set("BHD IQD JOD KWD LYD OMR TND".split(" "));

/** Decimal places of a currency; 2 when unknown. */
export function currencyDecimals(code: string = currencyCode()): number {
  const iso = code.trim().toUpperCase();
  if (ZERO_DECIMAL.has(iso)) return 0;
  return THREE_DECIMAL.has(iso) ? 3 : 2;
}

/** Half-up on the value's 4dp form, away from zero. With 2 decimals this is exactly round2(). */
export function roundMoney(value: number, decimals: number = currencyDecimals()): number {
  const units = Math.round((Number(value) || 0) * 10000);
  const divisor = 10 ** (4 - decimals);
  const sign = units < 0 ? -1 : 1;
  return (sign * Math.floor((Math.abs(units) + divisor / 2) / divisor)) / 10 ** decimals;
}

/** Math.round at the currency's decimals (screen arithmetic that never used the 4dp half-up form). */
export function roundNearest(value: number, decimals: number = currencyDecimals()): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/** How far a collected amount may differ from the payable on screen. 2-decimal currencies keep 0.01. */
export function paymentSlack(decimals: number = currencyDecimals()): number {
  return decimals === 2 ? 0.01 : moneyTolerance(decimals);
}

/** Smallest amount of the currency, for number inputs. */
export function moneyStep(decimals: number = currencyDecimals()): string {
  return decimals > 0 ? (1 / 10 ** decimals).toFixed(decimals) : "1";
}

/** Fraction digits for toLocaleString() of an amount. */
export function moneyDigits(decimals: number = currencyDecimals()): Intl.NumberFormatOptions {
  return { minimumFractionDigits: decimals, maximumFractionDigits: decimals };
}

/** An amount up to this is "nothing left": just under the smallest unit (0.009 for 2 decimals, 0.0009 for 3). */
export function settledWithin(decimals: number = currencyDecimals()): number {
  return Number((0.9 / 10 ** decimals).toPrecision(12));
}

/** Half of the smallest unit, for comparing two amounts. */
export function moneyTolerance(decimals: number = currencyDecimals()): number {
  return 0.5 / 10 ** decimals;
}
