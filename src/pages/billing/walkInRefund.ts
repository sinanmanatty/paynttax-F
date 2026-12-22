import { roundMoney } from "../../utils/money";

/** One way the original walk-in bill was paid and what of it can still be paid back (GET /sales-return/from-source). */
export interface RefundTender {
  mode: string;
  bank_id: number | null;
  bank_name?: string | null;
  remaining: number;
}

/** A bill without a customer account: there is no account to credit, so its return is paid back. */
export const isWalkInBill = (s: { source_type?: unknown; source_id?: unknown; walk_in?: unknown }): boolean =>
  s.source_type === "invoice" && !!s.source_id && s.walk_in === true;

/** Preview of the server's own split: in tender order, never more than each payment received. `short` is what is not covered. */
export function planWalkInRefund(tenders: RefundTender[], total: number) {
  let left = roundMoney(total);
  const splits: { label: string; amount: number }[] = [];
  for (const tender of tenders) {
    const amount = roundMoney(Math.min(left, tender.remaining));
    if (amount <= 0) continue;
    splits.push({ label: tender.bank_name || tender.mode, amount });
    left = roundMoney(left - amount);
  }
  return { splits, short: left };
}
