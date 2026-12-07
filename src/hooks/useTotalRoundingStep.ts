import { useEffect, useState } from "react";
import { getTaxSettings } from "../services/creations/taxSettingsService";

export type RoundingMode = "nearest" | "up" | "down";

// Company Round Off from Settings > Accounting (tax_settings): step is 0 = none (default, also while loading or
// when the request fails), 0.05 or 1. mode is the direction for SALES totals; purchases always use nearest.
export function useSalesRounding(): { step: number; mode: RoundingMode } {
  const [rounding, setRounding] = useState<{ step: number; mode: RoundingMode }>({ step: 0, mode: "nearest" });
  useEffect(() => {
    let cancelled = false;
    getTaxSettings()
      .then((res) => {
        const raw = res?.data?.data?.total_rounding;
        const step = raw === "0.05" ? 0.05 : raw === "1" ? 1 : 0;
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
// Works in whole cents so float noise can never push Up / Down one step too far. Mirrors the backend
// services/billing/roundOff.py.
export function roundOffFor(base: number, step: number, mode: RoundingMode = "nearest"): number {
  if (!step || step <= 0) return 0;
  const cents = Math.round((base + Number.EPSILON) * 100);
  const stepCents = Math.round(step * 100);
  const toStep = mode === "up" ? Math.ceil : mode === "down" ? Math.floor : Math.round;
  const target = toStep(cents / stepCents) * stepCents;
  if (mode === "down" && cents > 0 && target <= 0) return 0; // never round a payable away to nothing
  return (target - cents) / 100;
}
