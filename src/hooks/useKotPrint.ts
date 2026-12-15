import { useCallback, useEffect, useMemo, useState } from "react";

import { usePrintSettings } from "../context/PrintSettingsContext";
import { getKitchens } from "../services/creations/kotMasterService";
import { printKotTicket, type KotPrintData } from "../utils/kotPrint";
import { resolveKotPrint } from "../utils/kotPrintProfile";

/** Kitchen station id -> name from the kitchen master rows. */
export function stationNames(rows: unknown): Record<number, string> {
  const list = Array.isArray(rows) ? rows : [];
  const out: Record<number, string> = {};
  for (const row of list) {
    const r = row as { id?: unknown; name?: unknown };
    if (typeof r?.id === "number" && typeof r?.name === "string" && r.name.trim()) out[r.id] = r.name.trim();
  }
  return out;
}

/**
 * Prints a KOT with the tenant's kitchen-ticket print settings (paper, font, copies, header, footer) and one ticket
 * per kitchen station. `stations` (id -> name) can be passed when the screen already has the kitchens; otherwise
 * they are loaded once.
 */
export function useKotPrint(stations?: Record<number, string>) {
  const { settings } = usePrintSettings();
  const cfg = useMemo(() => resolveKotPrint(settings), [settings]);
  const [loaded, setLoaded] = useState<Record<number, string>>({});

  useEffect(() => {
    if (stations) return;
    let cancelled = false;
    getKitchens()
      .then((res) => {
        const body = (res as any)?.data?.data ?? (res as any)?.data;
        if (!cancelled) setLoaded(stationNames(Array.isArray(body) ? body : body?.items ?? body?.rows));
      })
      .catch(() => {
        /* tickets fall back to "Kitchen <id>" */
      });
    return () => {
      cancelled = true;
    };
  }, [stations]);

  const names = stations ?? loaded;
  const printKot = useCallback((kot: KotPrintData) => printKotTicket(kot, cfg, names), [cfg, names]);
  return { printKot, config: cfg };
}
