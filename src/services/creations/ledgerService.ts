import api from "../../api/api"; // adjust this import to match your actual axios instance path
import { getPaymentModes } from "./paymentModeService";

// includeBankLedgers=true also returns each Bank's own auto-linked Ledger
// (hidden by default so it doesn't clutter the manual voucher-entry ledger
// picker / Ledger Master list). Ledger Report needs it true — pulling a
// bank account's own statement is a standard accounting requirement.
// includeAutoParties=true also returns the built-in Cash Sale / Cash Purchase ledgers, for totals of money owed.
export const getAllLedgers = (includeBankLedgers = false, includeAutoParties = false) =>
  api.get("/ledger", {
    params: {
      ...(includeBankLedgers ? { include_bank_ledgers: true } : {}),
      ...(includeAutoParties ? { include_auto_parties: true } : {}),
    },
  });

export const getPaymentModeLedgers = async () => {
  const [ledgerRes, modeRes] = await Promise.all([
    getAllLedgers(),
    getPaymentModes().catch(() => ({ data: { data: [] } })),
  ]);
  const ledgers = ledgerRes?.data?.data ?? ledgerRes?.data ?? [];
  const modes = modeRes?.data?.data ?? modeRes?.data ?? [];

  const mappedNames = (Array.isArray(modes) ? modes : [])
    .filter((m: any) => m?.is_active !== false && m?.target_active !== false && m?.name)
    .map((m: any) => String(m.name).trim())
    .filter(Boolean);

  // An INACTIVE Payment Mode master row also hides a same-named ledger:
  // the backend refuses to post an inactive mode (no silent fallback).
  const inactiveMapped = new Set(
    (Array.isArray(modes) ? modes : [])
      .filter((m: any) => m?.name && (m?.is_active === false || m?.target_active === false))
      .map((m: any) => String(m.name).trim().toLowerCase()),
  );

  const ledgerNames = (Array.isArray(ledgers) ? ledgers : [])
    .filter((ledger: any) => ledger.status !== "Suspended" && ledger.list_in_payment_mode)
    .filter((ledger: any) => !inactiveMapped.has(String(ledger.ledger_name || "").trim().toLowerCase()))
    .map((ledger: any) => String(ledger.ledger_name || "").trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const combined: string[] = [];
  for (const name of [...mappedNames, ...ledgerNames]) {
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    combined.push(name);
  }
  return combined;
};

export const getLedgerSummary = () => api.get("/ledger/summary");

// `purpose` "purchase_adjustment": only the expense / income ledgers a Purchase Adjustment Entry line may post to.
export const searchLedgers = (q: string, purpose?: string) =>
  api.get("/ledger/search", { params: purpose ? { q, purpose } : { q } });

export const getLedgerById = (id: number) => api.get(`/ledger/${id}`);

export const createLedger = (payload: any) => api.post("/ledger", payload);

export const updateLedger = (id: number, payload: any) =>
  api.put(`/ledger/${id}`, payload);
