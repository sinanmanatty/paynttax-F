// Manual Receipt/Payment Voucher settlement resolution (2026-10-06).
//
// A manual voucher (POST /accounting/vouchers) is FREE DOUBLE ENTRY: the
// backend posts exactly the ledger rows sent, and payment_mode / bank_id are
// metadata. This module decides which ledger the *generated* settlement row
// should use for a payment mode, and which bank_id (if any) honestly
// describes that mode. Order mirrors services/accounting/rules/_shared.py::
// settlement_ledger so a manual voucher and an invoice agree on what a mode
// means:
//
//   CASH                -> CASH ledger, bank_id null
//   BANK / CHEQUE       -> the bank picked for THIS voucher (default: the
//                          primary eligible bank, or the only eligible bank),
//                          that bank's own ledger, bank_id = that bank
//   <eligible bank name> -> that exact bank, never the primary
//   any other mode      -> the exact "List in Payment Mode" ledger with that
//                          name (tenant-owned first, then shared system),
//                          bank_id null
//
// Anything that cannot be resolved returns an error instead of falling back
// to CASH or to the primary bank.

export type SettlementBank = {
  id?: number;
  bank_id?: number;
  name?: string;
  is_primary?: boolean;
  payment_eligible?: boolean;
};

export type SettlementLedger = {
  id: number;
  ledger_name?: string;
  ledger_code?: string;
  admin_id?: number | null;
  is_system?: boolean;
  list_in_payment_mode?: boolean;
  status?: string;
  bank_id?: number | null;
};

export type VoucherSettlement = {
  kind: "cash" | "bank" | "ledger" | "unresolved";
  ledgerId: number | null;
  ledgerName: string;
  bankId: number | null;
  error: string | null;
};

const normalize = (value: unknown) => String(value ?? "").trim().toLowerCase();

/** Modes whose bank is chosen per voucher (bank picker shown). */
export const isBankChoiceMode = (mode: string) => {
  const key = normalize(mode);
  return key === "bank" || key === "cheque";
};

export const settlementBankId = (bank: SettlementBank | undefined | null) =>
  bank ? bank.id ?? bank.bank_id ?? null : null;

export const eligibleSettlementBanks = (banks: SettlementBank[]) =>
  banks.filter((bank) => bank.payment_eligible && settlementBankId(bank) != null);

/** Same deterministic default PaymentSection uses for invoices. */
export const defaultSettlementBank = (banks: SettlementBank[]) => {
  const eligible = eligibleSettlementBanks(banks);
  return eligible.find((bank) => bank.is_primary) ?? (eligible.length === 1 ? eligible[0] : undefined);
};

const unresolved = (error: string): VoucherSettlement => ({
  kind: "unresolved",
  ledgerId: null,
  ledgerName: "",
  bankId: null,
  error,
});

const findCashLedger = (ledgers: SettlementLedger[]) => {
  const cash = ledgers.filter((ledger) => normalize(ledger.ledger_name) === "cash" && !ledger.bank_id);
  return (
    cash.find((ledger) => normalize(ledger.ledger_code) === "cash" && ledger.admin_id == null) ??
    cash.find((ledger) => ledger.admin_id == null) ??
    cash[0]
  );
};

const bankSettlement = (
  bank: SettlementBank,
  ledgers: SettlementLedger[],
): VoucherSettlement => {
  const bankId = settlementBankId(bank);
  const ledger = ledgers.find((item) => bankId != null && item.bank_id === bankId);
  if (!ledger) {
    return {
      ...unresolved(`The ledger for bank "${bank.name || bankId}" is not available.`),
      kind: "bank",
      bankId,
    };
  }
  return {
    kind: "bank",
    ledgerId: ledger.id,
    ledgerName: ledger.ledger_name || bank.name || "",
    bankId,
    error: null,
  };
};

export function resolveVoucherSettlement({
  mode,
  banks,
  ledgers,
  selectedBankId = null,
}: {
  mode: string;
  banks: SettlementBank[];
  ledgers: SettlementLedger[];
  selectedBankId?: number | null;
}): VoucherSettlement {
  const key = normalize(mode);
  const label = String(mode ?? "").trim();
  if (!key) return unresolved("Choose a payment mode.");

  if (key === "cash") {
    const cash = findCashLedger(ledgers);
    if (!cash) return unresolved("The CASH ledger is not available.");
    return { kind: "cash", ledgerId: cash.id, ledgerName: cash.ledger_name || "CASH", bankId: null, error: null };
  }

  const eligible = eligibleSettlementBanks(banks);

  if (isBankChoiceMode(mode)) {
    let bank: SettlementBank | undefined;
    if (selectedBankId != null) {
      bank = eligible.find((item) => settlementBankId(item) === selectedBankId);
      if (!bank) return unresolved(`The selected bank is not available for ${label.toUpperCase()} payments.`);
    } else {
      bank = defaultSettlementBank(banks);
    }
    if (!bank) return unresolved(`Select an eligible bank for ${label.toUpperCase()} payment mode.`);
    return bankSettlement(bank, ledgers);
  }

  const namedBank = eligible.find((bank) => (bank.name || "").trim() === label);
  if (namedBank) return bankSettlement(namedBank, ledgers);

  const candidates = ledgers.filter(
    (ledger) =>
      ledger.list_in_payment_mode &&
      ledger.status !== "Suspended" &&
      !ledger.bank_id &&
      (ledger.ledger_name || "").trim() === label,
  );
  const owned = candidates.filter((ledger) => ledger.admin_id != null);
  const pool = owned.length ? owned : candidates.filter((ledger) => ledger.admin_id == null);
  if (pool.length > 1) return unresolved(`More than one ledger is configured as payment mode "${label}".`);
  if (pool.length === 1) {
    return { kind: "ledger", ledgerId: pool[0].id, ledgerName: pool[0].ledger_name || label, bankId: null, error: null };
  }
  return unresolved(`Payment mode "${label}" is not linked to a ledger.`);
}
