import { useEffect, useState } from "react";
import type { HoldItem } from "../../../components/POS/RecallHoldModal";
import { POS_HOLDS_STORAGE_KEY } from "./posHelpers";

/**
 * Held (parked) invoices, kept in localStorage so they survive a reload.
 * addHold adds the hold, or replaces the one with the same id (a sale with a price request stays in the list).
 * It returns false when the browser refuses to store it.
 */
export function usePosHolds() {
  const [heldInvoices, setHeldInvoices] = useState<HoldItem[]>([]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(POS_HOLDS_STORAGE_KEY);
      setHeldInvoices(saved ? JSON.parse(saved) : []);
    } catch {
      setHeldInvoices([]);
    }
  }, []);

  const persistHeldInvoices = (nextHolds: HoldItem[]) => {
    try {
      window.localStorage.setItem(
        POS_HOLDS_STORAGE_KEY,
        JSON.stringify(nextHolds),
      );
      setHeldInvoices(nextHolds);
      return true;
    } catch {
      return false;
    }
  };

  const addHold = (hold: HoldItem) => persistHeldInvoices(
    heldInvoices.some((item) => item.id === hold.id)
      ? heldInvoices.map((item) => (item.id === hold.id ? hold : item))
      : [hold, ...heldInvoices],
  );

  const removeHold = (id: string) =>
    persistHeldInvoices(heldInvoices.filter((item) => item.id !== id));

  return { heldInvoices, addHold, removeHold };
}
