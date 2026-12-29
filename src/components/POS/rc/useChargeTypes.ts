import { useCallback, useEffect, useMemo, useState } from "react";
import { listPosChargeTypes, type PosChargeType } from "../../../services/billing/posOrderService";

export type ChargeTypes = {
  types: PosChargeType[];
  reload: () => Promise<PosChargeType[]>;
  /** A type the till has just created. */
  add: (type: PosChargeType) => void;
};

/** The charge types of the company. They are set up on another page, so they are read again when the cashier comes back. */
export function useChargeTypes(on: boolean): ChargeTypes {
  const [types, setTypes] = useState<PosChargeType[]>([]);
  const reload = useCallback(async () => {
    const fresh = await listPosChargeTypes();
    setTypes(fresh);
    return fresh;
  }, []);
  const add = useCallback((type: PosChargeType) => setTypes((all) => (all.some((t) => t.id === type.id) ? all : [...all, type])), []);

  useEffect(() => {
    if (!on) return;
    const read = () => void reload().catch(() => undefined);
    read();
    window.addEventListener("focus", read);
    return () => window.removeEventListener("focus", read);
  }, [on, reload]);

  return useMemo(() => ({ types, reload, add }), [types, reload, add]);
}
