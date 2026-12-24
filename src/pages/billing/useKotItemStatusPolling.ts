import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { getKotById } from "../../services/creations/kotMasterService";
import type { KotRefire } from "../../utils/kotRefire";

/** Live kitchen status per KOT line for the KOTs on screen, polled every 15 s. Returns the map, its setter
 *  (the screen also patches it locally right after a void), the refires of those KOTs and "ask now". Moved verbatim out of RestaurantCafePOS.tsx. */
export function useKotItemStatusPolling(
  activeKotIdsInput: number[],
): [Record<number, string>, Dispatch<SetStateAction<Record<number, string>>>, KotRefire[], () => void] {
  const [itemStatusById, setItemStatusById] = useState<Record<number, string>>({});
  const [refires, setRefires] = useState<KotRefire[]>([]);
  const loadRef = useRef<() => void>(() => undefined);
  useEffect(() => {
    const activeKotIds = activeKotIdsInput;
    if (activeKotIds.length === 0) {
      setItemStatusById({});
      setRefires([]);
      loadRef.current = () => undefined;
      return;
    }
    let cancelled = false;
    const load = () => {
      Promise.allSettled(activeKotIds.map((id) => getKotById(id))).then((results) => {
        if (cancelled) return;
        const next: Record<number, string> = {};
        const again: KotRefire[] = [];
        for (const r of results) {
          if (r.status !== "fulfilled") continue;
          const k = (r.value as any)?.data?.data ?? (r.value as any)?.data;
          again.push(...(k?.refires ?? []));
          for (const item of k?.items ?? []) {
            next[item.id] = item.line_status;
          }
        }
        setItemStatusById(next);
        setRefires(again);
        const failed = results.filter((r) => r.status === "rejected");
        if (failed.length) console.error("Some KOTs failed to load for status polling:", failed);
      });
    };
    load();
    loadRef.current = load;
    const interval = setInterval(load, 15000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [activeKotIdsInput]);

  const askNow = useCallback(() => loadRef.current(), []);
  return [itemStatusById, setItemStatusById, refires, askNow];
}
