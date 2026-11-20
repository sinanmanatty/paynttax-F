import { useCallback, useEffect, useState } from "react";
import { getOfflineDb } from "./offlineDb";
import { defaultFetchers, ensureLease, pendingBillCount, syncMasterData } from "./offlineCacheService";
import { remainingNumbers } from "./leaseStore";
import { getTenantId, getTerminalId } from "./offlineBilling";
import { useOnlineStatus } from "./useOnlineStatus";

/**
 * Keeps the offline cache warm while the POS is open: on mount and every time the connection
 * returns it refreshes products/taxes/customers and tops up the terminal's invoice numbers.
 * Failures are silent on purpose; the POS keeps working online and the badge shows the state.
 */
export function useOfflineSync() {
  const { online } = useOnlineStatus();
  const [pending, setPending] = useState(0);
  const [numbersLeft, setNumbersLeft] = useState<number | null>(null);

  const refreshCounts = useCallback(async () => {
    const tenant = getTenantId();
    if (!tenant) return;
    try {
      const db = getOfflineDb(tenant);
      setPending(await pendingBillCount(db));
      setNumbersLeft(await remainingNumbers(db, getTerminalId()));
    } catch {
      /* IndexedDB unavailable (private mode): offline billing simply stays off */
    }
  }, []);

  useEffect(() => {
    const tenant = getTenantId();
    if (!tenant) return;
    let alive = true;
    (async () => {
      try {
        if (online) {
          const db = getOfflineDb(tenant);
          const f = await defaultFetchers();
          await syncMasterData(db, f);
          await ensureLease(db, getTerminalId(), f);
        }
      } catch {
        /* keep working on the existing cache */
      } finally {
        if (alive) await refreshCounts();
      }
    })();
    return () => {
      alive = false;
    };
  }, [online, refreshCounts]);

  return { online, pending, numbersLeft, refreshCounts };
}
