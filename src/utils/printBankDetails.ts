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

const bankPaymentModeKeys = new Set([
  "bank",
  "bank transfer",
  "cheque",
  "online",
  "upi",
  "card",
  "google pay",
  "neft",
  "rtgs",
  "imps",
]);

const cashPaymentModeKeys = new Set(["cash", "credit", "multiple"]);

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

export function resolvePrintBankDetails(
  banks: BankRecord[],
  paymentMode: string,
): PrintBankDetails | null {
  const modeKey = normalizePaymentKey(paymentMode);
  if (!modeKey || cashPaymentModeKeys.has(modeKey)) return null;

  const exactBank = banks.find((bank) => normalizePaymentKey(bank.name) === modeKey);
  const fallbackBank =
    banks.find((bank) => bank.is_primary) ||
    banks.find((bank) => bank.is_default) ||
    (bankPaymentModeKeys.has(modeKey) ? banks[0] : null);

  const bank = exactBank || fallbackBank;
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
