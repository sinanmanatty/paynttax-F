import { currencyCode, currencySign, formatMoney } from "./currency";
import { roundNearest } from "./money";

// "Fast Cash" quick-fill helper -- Lightspeed-style [Exact][₹500][₹1000]...
// buttons so a cashier taking cash almost never types the tendered amount
// by hand. Purely a UI convenience: nothing here is persisted anywhere --
// the invoice is still settled for the cart's grand_total regardless of
// what a cashier keys in as "tendered" (see ActionControls.tsx / the CASH
// row in SplitPaymentModal.tsx). Change-due display only.
//
// Note denominations per currency -- next-largest-note-up is the natural
// mental model cashiers already use ("customer handed me a 500").
const INR_NOTES = [50, 100, 200, 500, 1000, 2000, 5000];
const OTHER_NOTES = [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];

export type FastCashOption = { label: string; amount: number };

/**
 * First entry is always "Exact" (tendered === total, zero change due).
 * Followed by up to 3 distinct standard notes >= total, smallest first.
 */
export function getFastCashOptions(total: number): FastCashOption[] {
  const exact = roundNearest(total || 0);
  if (exact <= 0) return [];

  const notes = currencyCode() === "INR" ? INR_NOTES : OTHER_NOTES;
  const roundUps = notes.filter((n) => n > exact).slice(0, 3);

  return [
    { label: `Exact ${currencySign()}${Number.isInteger(exact) ? exact : formatMoney(exact)}`, amount: exact },
    ...roundUps.map((n) => ({ label: `${currencySign()}${n}`, amount: n })),
  ];
}
