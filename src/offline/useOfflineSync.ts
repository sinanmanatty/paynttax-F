import { useCallback, useEffect, useState } from "react";
import { getOfflineDb } from "./offlineDb";
import { defaultFetchers, ensureLease, pendingBillCount, syncMasterData } from "./offlineCacheService";
import { remainingNumbers } from "./leaseStore";
import { getTenantId, getTerminalId } from "./offlineBilling";
import { conflictCount, defaultSyncPost, syncOutbox } from "./offlineSyncRunner";
import { useOnlineStatus } from "./useOnlineStatus";

const RETRY_MS = 30_000;

/**
 * Keeps the offline side of the POS in step while it is open. When online (on mount, on
 * reconnect, and every 30s while bills are waiting) it:
 *   1. posts queued offline bills, oldest first
 *   2. refreshes products/taxes/customers
 *   3. tops up the terminal's invoice numbers
 * Failures are silent on purpose; the POS keeps working and the badge shows the state.
 */
export function useOfflineSync() {
  const { online } = useOnlineStatus();
  const [pending, setPending] = useState(0);
  const [conflicts, setConflicts] = useState(0);
  const [numbersLeft, setNumbersLeft] = useState<number | null>(null);

  const refreshCounts = useCallback(async () => {
    const tenant = getTenantId();
    if (!tenant) return;
    try {
      const db = getOfflineDb(tenant);
      setPending(await pendingBillCount(db));
      setConflicts(await conflictCount(db));
      setNumbersLeft(await remainingNumbers(db, getTerminalId()));
    } catch {
      /* IndexedDB unavailable (private mode): offline billing simply stays off */
    }
  }, []);

  const runSync = useCallback(async () => {
    const tenant = getTenantId();
    if (!tenant) return;
    try {
      const db = getOfflineDb(tenant);
      await syncOutbox(db, await defaultSyncPost());
      const f = await defaultFetchers();
      await syncMasterData(db, f);
      await ensureLease(db, getTerminalId(), f);
    } catch {
      /* keep working on the existing cache */
    } finally {
      await refreshCounts();
    }
  }, [refreshCounts]);

  useEffect(() => {
    if (!getTenantId()) return;
    if (online) void runSync();
    else void refreshCounts();
  }, [online, runSync, refreshCounts]);

  useEffect(() => {
    if (!online || pending === 0) return;
    const t = setInterval(() => void runSync(), RETRY_MS);
    return () => clearInterval(t);
  }, [online, pending, runSync]);

  return { online, pending, conflicts, numbersLeft, refreshCounts, runSync };
}
