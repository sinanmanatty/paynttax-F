// 2026-08-24: shared money formatting — fixes Ledger Fund page showing raw
// unrounded floats (e.g. "-998.5150000000001") and bare "-" negatives.
// Reused anywhere a rupee amount or accounting balance needs display.

import { getTenantId } from "./tenant";
import { currencyDecimals, moneyDigits } from "./money";

/** Digit grouping follows the currency, never the PC's language settings:
 *  INR uses lakh/crore (12,34,567.50), every other currency 1,234,567.50. */
export function numberLocale(code: string = currencyCode()): string {
  return code === "INR" || code === "\u20b9" ? "en-IN" : "en-US";
}

/** The one amount formatter for screens and printed bills: two decimals,
 *  grouped by currency. Never use the result as an input value or payload. */
export function formatMoney(val: unknown, code?: string): string {
  const n = Number(val) || 0;
  return n.toLocaleString(numberLocale(code || currencyCode()), moneyDigits(currencyDecimals(code || currencyCode())));
}

/**
 * Accounting-style balance notation: positive -> "DR" (debit, owed to us),
 * non-positive -> "CR" (credit). Matches the pre-existing red/orange-vs-green
 * color convention already used on the Ledger Fund tables (balance > 0 = red
 * /orange, balance <= 0 = green) — this just adds the CR/DR suffix and drops
 * the raw minus sign.
 */
export function formatBalance(val: unknown): { text: string; isDebit: boolean } {
  const n = Number(val) || 0;
  const isDebit = n > 0;
  return { text: `${formatMoney(Math.abs(n))} ${isDebit ? "DR" : "CR"}`, isDebit };
}

// ── Tenant currency ──────────────────────────────────────────────────────────
// Screens must never hardcode a currency. The company's currency code is cached
// here (filled by utils/tenantCurrencyLoader.ts from GET /profile/me) and read
// synchronously while rendering. Unknown currency renders nothing: showing no
// symbol is safe, showing another country's symbol is not.

const STORAGE_KEY = "tenantCurrency";
const SYMBOLS: Record<string, string> = { INR: "₹", USD: "$", GBP: "£", EUR: "€" };

let forcedForTests: string | null = null;

export function forceCurrencyForTests(code: string | null): void {
  forcedForTests = code;
}

export function storeCurrency(code: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ tenant: getTenantId(), code }));
  } catch {
    // Storage blocked: screens show no symbol until it is available.
  }
}

/** ISO code of the logged-in company ("INR", "AED"), or "" while unknown. */
export function currencyCode(): string {
  if (forcedForTests !== null) return forcedForTests;
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return saved && saved.tenant === getTenantId() ? String(saved.code || "") : "";
  } catch {
    return "";
  }
}

/** Symbol or code with no trailing space, for "<mark> 100.00" layouts. */
export function currencyMark(code: string = currencyCode()): string {
  return SYMBOLS[code] ?? code;
}

/** Prefix written directly against an amount: "₹100.00" but "AED 100.00". */
export function currencySign(code: string = currencyCode()): string {
  return SYMBOLS[code] ?? (code ? `${code} ` : "");
}
