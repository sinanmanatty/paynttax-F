// "Fast Cash" quick-fill helper -- Lightspeed-style [Exact][₹500][₹1000]...
// buttons so a cashier taking cash almost never types the tendered amount
// by hand. Purely a UI convenience: nothing here is persisted anywhere --
// the invoice is still settled for the cart's grand_total regardless of
// what a cashier keys in as "tendered" (see ActionControls.tsx / the CASH
// row in SplitPaymentModal.tsx). Change-due display only.
//
// Standard INR note denominations -- next-largest-note-up is the natural
// mental model cashiers already use ("customer handed me a 500").
const NOTE_LADDER = [50, 100, 200, 500, 1000, 2000, 5000];

export type FastCashOption = { label: string; amount: number };

/**
 * First entry is always "Exact" (tendered === total, zero change due).
 * Followed by up to 3 distinct standard notes >= total, smallest first.
 */
export function getFastCashOptions(total: number): FastCashOption[] {
  const exact = Math.round((total || 0) * 100) / 100;
  if (exact <= 0) return [];

  const roundUps = NOTE_LADDER.filter((n) => n > exact).slice(0, 3);

  return [
    { label: `Exact ₹${exact.toFixed(0)}`, amount: exact },
    ...roundUps.map((n) => ({ label: `₹${n}`, amount: n })),
  ];
}
