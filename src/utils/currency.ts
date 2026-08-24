// 2026-08-24: shared money formatting — fixes Ledger Fund page showing raw
// unrounded floats (e.g. "-998.5150000000001") and bare "-" negatives.
// Reused anywhere a rupee amount or accounting balance needs display.

export function formatMoney(val: unknown): string {
  const n = Number(val) || 0;
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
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
