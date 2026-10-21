type Row = {
  type: "Debit" | "Credit";
  ledgerId: number | null;
  debitAmount: number;
  creditAmount: number;
};

const isTwoDecimals = (n: number) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;

/** Client-side Contra rules (the backend enforces the same ones). Returns an
 *  error message, or null when the rows look postable. Eligibility of the
 *  accounts themselves (Cash/Bank, tenant-owned) is guaranteed by the ledger
 *  list the selector is fed from and re-checked server-side. */
export function validateContraRows(rows: Row[]): string | null {
  let debitCents = 0;
  let creditCents = 0;
  const debitLedgers = new Set<number>();
  const creditLedgers = new Set<number>();

  for (const row of rows) {
    const amount = Number(row.type === "Debit" ? row.debitAmount : row.creditAmount) || 0;
    if (!row.ledgerId && amount === 0) continue; // untouched blank row is ignored
    if (!row.ledgerId) return "Choose a Cash/Bank account for every row with an amount";
    if (!(amount > 0)) return "Enter a positive amount for every selected account";
    if (!isTwoDecimals(amount)) return "Amounts can have at most 2 decimal places";
    if (row.type === "Debit") {
      debitCents += Math.round(amount * 100);
      debitLedgers.add(row.ledgerId);
    } else {
      creditCents += Math.round(amount * 100);
      creditLedgers.add(row.ledgerId);
    }
  }

  if (!debitLedgers.size || !creditLedgers.size) return "A contra voucher needs at least one debit and one credit";
  for (const id of debitLedgers) {
    if (creditLedgers.has(id)) return "The same account cannot be on both the debit and credit side";
  }
  if (debitCents !== creditCents) return "Total Debit must equal Total Credit";
  return null;
}

/** Stable fingerprint of a save payload, used to decide whether a retry is the
 *  same submission attempt. */
export function contraSignature(p: {
  voucher_date?: string;
  ref_inv_no?: string;
  narration?: string;
  lines: { debit_credit: string; ledger_id: number | null; debit_amount: number; credit_amount: number; narration?: string }[];
}): string {
  return JSON.stringify([
    p.voucher_date ?? "", p.ref_inv_no ?? "", p.narration ?? "",
    p.lines.map((l) => [l.debit_credit, l.ledger_id, l.debit_amount, l.credit_amount, l.narration ?? ""]),
  ]);
}
