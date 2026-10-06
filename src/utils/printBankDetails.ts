import { useEffect, useState } from "react";
import { getBanks } from "../services/creations/bankService";
import { getResponseList } from "./apiResponse";

export type PrintBankDetails = {
  bankName: string;
  accountName: string;
  accountNumber: string;
  iban: string;
  swift: string;
  branch: string;
};

type BankRecord = {
  id?: number;
  bank_id?: number;
  name?: string;
  account_name?: string;
  account_number?: string;
  iban?: string;
  swift?: string;
  branch_name?: string;
  branch_address?: string;
  is_primary?: boolean;
  is_default?: boolean;
};

function normalizePaymentKey(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

export function getPrintablePaymentMode(
  formState: Record<string, any>,
  fallback = "CASH",
) {
  const splits: { mode?: string }[] = formState.payments || [];

  if (splits.length > 1) return "MULTIPLE";
  if (splits.length === 1) return splits[0].mode || fallback;

  return formState.payment_method || formState.refund_method || fallback;
}

// Bank details printed on a document (2026-10-06 payment contract):
//   * BANK            -> the document's own selected bank (bankId); a
//                        document without one (legacy) keeps the old
//                        primary / default / first-bank fallback.
//   * a Bank's name   -> that bank (legacy bank-name payment mode).
//   * anything else   -> none. CASH / CREDIT / MULTIPLE / CREDIT_NOTE and
//                        every payment-mode ledger (UPI, CARD, GOOGLE PAY,
//                        NEFT, ...) settle without a Bank record, so no
//                        bank is shown for them.
export function resolvePrintBankDetails(
  banks: BankRecord[],
  paymentMode: string,
  bankId?: number | null,
): PrintBankDetails | null {
  const modeKey = normalizePaymentKey(paymentMode);
  if (!modeKey) return null;

  const exactBank = banks.find((bank) => normalizePaymentKey(bank.name) === modeKey);
  const selectedBank =
    modeKey === "bank"
      ? (bankId != null ? banks.find((b) => (b.id ?? b.bank_id) === bankId) : undefined) ||
        banks.find((b) => b.is_primary) ||
        banks.find((b) => b.is_default) ||
        banks[0]
      : undefined;

  const bank = exactBank || selectedBank;
  if (!bank) return null;

  return {
    bankName: bank.name || "",
    accountName: bank.account_name || "",
    accountNumber: bank.account_number || "",
    iban: bank.iban || "",
    swift: bank.swift || "",
    branch: bank.branch_name || bank.branch_address || "",
  };
}

export function usePrintableBanks() {
  const [banks, setBanks] = useState<BankRecord[]>([]);

  useEffect(() => {
    getBanks()
      .then((res) => setBanks(getResponseList<BankRecord>(res)))
      .catch(() => setBanks([]));
  }, []);

  return banks;
}
