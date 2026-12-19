import { useCallback, useEffect, useRef, useState } from "react";
import { getAllCustomers, getCustomerById } from "../../services/creations/customerService";
import { formatMoney } from "../../utils/currency";

export type CustomerOption = {
  id: number;
  name: string;
  trn: string;
  creditPeriod?: number;
  phone: string;
  email: string;
  code?: string;
  category?: string;
};

export type CustomerLedgerBalance = {
  customerId: number | null;
  status: "idle" | "loading" | "ready" | "error";
  amount?: number;
  // D-02: the customer's saved credit limit; undefined when not set (blank or 0).
  creditLimit?: number;
};

function positiveOrUndefined(value: unknown): number | undefined {
  const n = Number(value);
  return value !== null && value !== undefined && value !== "" && Number.isFinite(n) && n > 0 ? n : undefined;
}

export function customerLedgerBalanceTone(balance: CustomerLedgerBalance): string {
  if (balance.status !== "ready" || balance.amount === undefined) return "text-slate-600";
  return balance.amount > 0 ? "text-green-600" : balance.amount < 0 ? "text-red-600" : "text-slate-600";
}

export function formatCustomerLedgerBalance(balance: CustomerLedgerBalance, currency = ""): string {
  if (balance.status === "loading") return "Loading balance…";
  if (balance.status === "error") return "Balance unavailable";
  if (balance.status !== "ready" || balance.amount === undefined) return "Select customer";
  if (!currency.trim()) return "Loading currency…";
  const value = formatMoney(Math.abs(balance.amount));
  return `CLOSING BALANCE: ${currency.trim()} ${value}${balance.amount > 0 ? " Dr" : balance.amount < 0 ? " Cr" : ""}`;
}

export function useCustomerLedgerBalance(customerId: number | null) {
  const [balance, setBalance] = useState<CustomerLedgerBalance>({ customerId: null, status: "idle" });
  const requestId = useRef(0);
  const refresh = useCallback(() => {
    const currentRequest = ++requestId.current;
    if (!customerId) {
      setBalance({ customerId: null, status: "idle" });
      return;
    }
    setBalance({ customerId, status: "loading" });
    getCustomerById(customerId).then((response) => {
      if (currentRequest !== requestId.current) return;
      const amount = response?.data?.current_ledger_balance;
      const creditLimit = positiveOrUndefined(response?.data?.credit_limit);
      if (typeof amount !== "number" || !Number.isFinite(amount)) {
        setBalance({ customerId, status: "error", creditLimit });
        return;
      }
      setBalance({ customerId, status: "ready", amount, creditLimit });
    }).catch(() => {
      if (currentRequest === requestId.current) setBalance({ customerId, status: "error" });
    });
  }, [customerId]);

  useEffect(() => {
    const scheduled = window.setTimeout(refresh, 0);
    return () => { window.clearTimeout(scheduled); requestId.current += 1; };
  }, [refresh]);

  return {
    balance: balance.customerId === customerId ? balance :
      { customerId, status: customerId ? "loading" : "idle" } as CustomerLedgerBalance,
    refresh,
  };
}

export function useCustomers() {
  const [customers, setCustomers] = useState<CustomerOption[]>([]);

  const loadCustomers = useCallback(() => {
    getAllCustomers()
      .then((res) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        setCustomers(
          raw.map((c: Record<string, unknown>) => ({
            id: Number(c.id),
            name: String(c.name ?? c.ledger_name ?? c.customer_name ?? `Customer #${c.id}`),
            trn: String(c.trn ?? c.trn_no ?? ""),
            creditPeriod: Number.isFinite(Number(c.credit_period)) && c.credit_period != null
              ? Number(c.credit_period) : undefined,
            phone: String(c.phone ?? c.mobile ?? c.phone_number ?? ""),
            email: String(c.email ?? ""),
            code: c.code ?? c.customer_code ?? c.ledger_code
              ? String(c.code ?? c.customer_code ?? c.ledger_code) : undefined,
            category: c.category ?? c.group_name ?? c.account_group
              ? String(c.category ?? c.group_name ?? c.account_group) : undefined,
          })),
        );
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  return { customers, reloadCustomers: loadCustomers };
}
