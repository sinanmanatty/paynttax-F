import { useEffect, useState } from "react";
import { getTaxSettings } from "../services/creations/taxSettingsService";
import { currencyDecimals } from "../utils/money";
import { withOfflineCopy } from "../offline/offlineCopy";

export type RoundingMode = "nearest" | "up" | "down";

const STEPS: Record<string, number> = { "0.005": 0.005, "0.05": 0.05, "1": 1 };

// Company Round Off from Settings > Accounting (tax_settings): step is 0 = none (default, also while loading or
// when the request fails), 0.005 (3-decimal currencies), 0.05 or 1. mode is the direction for SALES totals; purchases always use nearest.
export function useSalesRounding(): { step: number; mode: RoundingMode } {
  const [rounding, setRounding] = useState<{ step: number; mode: RoundingMode }>({ step: 0, mode: "nearest" });
  useEffect(() => {
    let cancelled = false;
    // Kept for offline work: an offline POS bill is rounded the same way.
    withOfflineCopy("tax-settings", () => getTaxSettings())
      .then((res) => {
        const raw = res?.data?.data?.total_rounding;
        const step = STEPS[String(raw)] ?? 0;
        const rawMode = res?.data?.data?.total_rounding_mode;
        const mode: RoundingMode = rawMode === "up" || rawMode === "down" ? rawMode : "nearest";
        if (!cancelled) setRounding({ step, mode });
      })
      .catch(() => {
        if (!cancelled) setRounding({ step: 0, mode: "nearest" });
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return rounding;
}

export function useTotalRoundingStep(): number {
  return useSalesRounding().step;
}

// Round Off amount that brings `base` to a multiple of `step` in the direction of `mode`. 0 when no step.
// Works in whole minor units so float noise can never push Up / Down one step too far. Mirrors the backend
// services/billing/roundOff.py.
export function roundOffFor(
  base: number,
  step: number,
  mode: RoundingMode = "nearest",
  decimals: number = currencyDecimals(),
): number {
  if (!step || step <= 0) return 0;
  const factor = 10 ** decimals;
  const units = Math.round((base + Number.EPSILON) * factor);
  const stepUnits = Math.round(step * factor);
  if (!stepUnits) return 0; // step smaller than the currency's smallest unit
  const toStep = mode === "up" ? Math.ceil : mode === "down" ? Math.floor : Math.round;
  const target = toStep(units / stepUnits) * stepUnits;
  if (mode === "down" && units > 0 && target <= 0) return 0; // never round a payable away to nothing
  return (target - units) / factor;
}
