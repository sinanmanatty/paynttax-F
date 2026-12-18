import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { getKotById } from "../../services/creations/kotMasterService";

/** Live kitchen status per KOT line for the KOTs on screen, polled every 15 s. Returns the map and its setter
 *  (the screen also patches it locally right after a void). Moved verbatim out of RestaurantCafePOS.tsx. */
export function useKotItemStatusPolling(
  activeKotIdsInput: number[],
): [Record<number, string>, Dispatch<SetStateAction<Record<number, string>>>] {
  const [itemStatusById, setItemStatusById] = useState<Record<number, string>>({});
  useEffect(() => {
    const activeKotIds = activeKotIdsInput;
    if (activeKotIds.length === 0) {
      setItemStatusById({});
      return;
    }
    let cancelled = false;
    const load = () => {
      Promise.allSettled(activeKotIds.map((id) => getKotById(id))).then((results) => {
        if (cancelled) return;
        const next: Record<number, string> = {};
        for (const r of results) {
          if (r.status !== "fulfilled") continue;
          const k = (r.value as any)?.data?.data ?? (r.value as any)?.data;
          for (const item of k?.items ?? []) {
            next[item.id] = item.line_status;
          }
        }
        setItemStatusById(next);
        const failed = results.filter((r) => r.status === "rejected");
        if (failed.length) console.error("Some KOTs failed to load for status polling:", failed);
      });
    };
    load();
    const interval = setInterval(load, 15000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [activeKotIdsInput]);

  return [itemStatusById, setItemStatusById];
}
