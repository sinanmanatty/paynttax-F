import { useCallback, useEffect, useMemo, useState } from "react";

import { usePrintSettings } from "../context/PrintSettingsContext";
import { getKitchens } from "../services/creations/kotMasterService";
import { resolveDeliverySlip } from "../utils/deliveryLayout";
import { fetchCompanyProfile } from "../utils/printCompanyProfile";
import { printDeliverySlip, printKotTicket, type DeliverySlipData, type KotPrintData } from "../utils/kotPrint";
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
  // The ticket and slip header is the company's own name unless the shop typed a header in Print Settings.
  const [companyName, setCompanyName] = useState("");
  useEffect(() => {
    let cancelled = false;
    fetchCompanyProfile()
      .then((p) => {
        if (!cancelled) setCompanyName(p.companyName || "");
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  const cfg = useMemo(() => {
    const base = resolveKotPrint(settings);
    return base.company_name ? base : { ...base, company_name: companyName };
  }, [settings, companyName]);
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
  const slipCfg = useMemo(() => {
    const base = resolveDeliverySlip(settings);
    return base.company_name ? base : { ...base, company_name: companyName };
  }, [settings, companyName]);
  /** The rider's slip, with the shop's delivery-slip layout. */
  const printDelivery = useCallback((data: DeliverySlipData) => printDeliverySlip(data, slipCfg), [slipCfg]);
  return { printKot, printDelivery, config: cfg };
}
