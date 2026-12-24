import { useCallback, useEffect, useMemo, useState } from "react";

import { usePrintSettings } from "../context/PrintSettingsContext";
import { getKitchens } from "../services/creations/kotMasterService";
import { resolveDeliverySlip } from "../utils/deliveryLayout";
import { useCompanyName, withCompanyName } from "./useCompanyName";
import {
  buildKotCancellationHtml, buildKotRefireHtml, printDeliverySlip, printKotCancellations, printKotTicket, printRefireSlip,
  type DeliverySlipData, type KotCancellation, type KotPrintData, type KotPrintItem,
} from "../utils/kotPrint";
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
 * Prints a KOT (and the rider's delivery slip) with the tenant's kitchen-ticket print settings (paper, font, copies, header, footer) and one ticket
 * per kitchen station. `stations` (id -> name) can be passed when the screen already has the kitchens; otherwise
 * they are loaded once.
 */
export function useKotPrint(stations?: Record<number, string>) {
  const { settings } = usePrintSettings();
  const companyName = useCompanyName();
  const cfg = useMemo(() => withCompanyName(resolveKotPrint(settings), companyName), [settings, companyName]);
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
  /** A kitchen without a screen hears of a cancellation only from paper. */
  const printCancellation = useCallback(
    (cancelled: KotCancellation[], reason: string) => printKotCancellations(cancelled, reason, cfg, names),
    [cfg, names],
  );
  /** Refire slip for the dish's station; with `undone` the slip that takes it back. */
  const printRefire = useCallback(
    (kot: KotPrintData, item: KotPrintItem, refire: { refire_no: string; reason: string; note?: string | null }, undone?: string) =>
      printRefireSlip(
        undone === undefined
          ? buildKotRefireHtml(kot, item, refire, cfg, names)
          : buildKotCancellationHtml(kot, [item], undone, cfg, names, "REFIRE"),
        cfg,
      ),
    [cfg, names],
  );
  const slipCfg = useMemo(() => withCompanyName(resolveDeliverySlip(settings), companyName), [settings, companyName]);
  /** The rider's slip, with the shop's delivery-slip layout. */
  const printDelivery = useCallback((data: DeliverySlipData) => printDeliverySlip(data, slipCfg), [slipCfg]);
  return { printKot, printCancellation, printRefire, printDelivery, config: cfg };
}
