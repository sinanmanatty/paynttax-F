import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { newlyReadyIds, readyKotsFor, type ReadyKot, type ReadyViewer } from "../utils/kotReady";

const MAX_ACKED = 200;

const storageKey = (userId: number | null) => `paynttax_ready_ack_${userId ?? "anon"}`;

const loadAcked = (userId: number | null): Set<number> => {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey(userId)) ?? "[]");
    return new Set(Array.isArray(raw) ? raw.filter((n): n is number => typeof n === "number") : []);
  } catch {
    return new Set();
  }
};

const saveAcked = (userId: number | null, ids: Set<number>) => {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(Array.from(ids).slice(-MAX_ACKED)));
  } catch {
    // Storage blocked: the badge just comes back after a reload.
  }
};

type Options<K extends ReadyKot> = {
  kots: K[];
  viewer: ReadyViewer;
  /** Off when the company has no kitchen screen: KOTs are then "completed" from the start, nothing to announce. */
  enabled: boolean;
  /** Called once per KOT the moment the kitchen finishes it, never for ones already ready on the first load. */
  onNewlyReady?: (kots: K[]) => void;
};

/** Which tables have food ready that the waiter has not yet looked at, plus a one-shot callback for the
 *  moment a KOT turns ready (toast / sound). Pure client state over the KOT list the screen already polls. */
export function useKotReadyAlerts<K extends ReadyKot>({ kots, viewer, enabled, onNewlyReady }: Options<K>) {
  const [acked, setAcked] = useState<Set<number>>(() => loadAcked(viewer.userId));
  const previousRef = useRef<Set<number> | null>(null);
  const callbackRef = useRef(onNewlyReady);
  callbackRef.current = onNewlyReady;

  const readyKots = useMemo(
    () => (enabled ? (readyKotsFor(kots, viewer) as K[]) : []),
    [enabled, kots, viewer],
  );

  useEffect(() => {
    // Wait for the first real list before remembering anything, or every ready KOT would announce itself on load.
    if (!enabled) return;
    const fresh = newlyReadyIds(previousRef.current, readyKots);
    previousRef.current = new Set(readyKots.map((k) => k.id));
    if (fresh.length) {
      const freshSet = new Set(fresh);
      callbackRef.current?.(readyKots.filter((k) => freshSet.has(k.id)));
    }
  }, [enabled, readyKots]);

  const unseenByTable = useMemo(() => {
    const map = new Map<number, number>();
    for (const kot of readyKots) {
      if (kot.table_id == null || acked.has(kot.id)) continue;
      map.set(kot.table_id, (map.get(kot.table_id) ?? 0) + 1);
    }
    return map;
  }, [readyKots, acked]);

  const acknowledgeTable = useCallback(
    (tableId: number) => {
      const ids = readyKots.filter((k) => k.table_id === tableId).map((k) => k.id);
      if (!ids.length) return;
      setAcked((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.add(id));
        saveAcked(viewer.userId, next);
        return next;
      });
    },
    [readyKots, viewer.userId],
  );

  return { unseenByTable, acknowledgeTable };
}
