import { useEffect, useState } from "react";
import { getSupplierById } from "../../services/creations/supplierService";
import type { CustomerLedgerBalance } from "../Billing/useCustomers";

export function useSupplierLedgerBalance(supplierId: number | null) {
  const [balance, setBalance] = useState<CustomerLedgerBalance>({ customerId: null, status: "idle" });

  useEffect(() => {
    if (!supplierId) return;
    let active = true;
    getSupplierById(supplierId).then((response) => {
      if (!active) return;
      const amount = response?.data?.data?.current_ledger_balance;
      setBalance(typeof amount === "number" && Number.isFinite(amount)
        ? { customerId: supplierId, status: "ready", amount }
        : { customerId: supplierId, status: "error" });
    }).catch(() => {
      if (active) setBalance({ customerId: supplierId, status: "error" });
    });
    return () => { active = false; };
  }, [supplierId]);

  return balance.customerId === supplierId ? balance :
    { customerId: supplierId, status: supplierId ? "loading" : "idle" } as CustomerLedgerBalance;
}
