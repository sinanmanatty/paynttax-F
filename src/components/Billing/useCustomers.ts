import { useCallback, useEffect, useState } from "react";
import { getAllCustomers } from "../../services/creations/customerService";

export type CustomerOption = {
  id: number;
  name: string;
  trn: string;
  phone: string;
  email: string;
  code?: string;
  closing_balance?: number;
  balance_type?: string;
  category?: string;
};

export function useCustomers() {
  const [customers, setCustomers] = useState<CustomerOption[]>([]);

  const loadCustomers = useCallback(() => {
    getAllCustomers()
      .then((res) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        setCustomers(
          raw.map((c: any) => ({
            id: c.id,
            name: c.name ?? c.ledger_name ?? c.customer_name ?? `Customer #${c.id}`,
            trn: c.trn ?? c.trn_no ?? "",
            phone: c.phone ?? c.mobile ?? c.phone_number ?? "",
            email: c.email ?? "",
            code: c.code ?? c.customer_code ?? c.ledger_code ?? undefined,
            closing_balance:
              c.closing_balance ?? c.balance ?? c.opening_balance ?? undefined,
            balance_type: c.balance_type ?? c.opening_type ?? undefined,
            category: c.category ?? c.group_name ?? c.account_group ?? undefined,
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
