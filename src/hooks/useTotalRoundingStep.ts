import { useEffect, useState } from "react";
import { getTaxSettings } from "../services/creations/taxSettingsService";

// Company Round Off step from Settings > Accounting (tax_settings.total_rounding):
// 0 = none (default, also while loading or when the request fails), 0.05 or 1.
export function useTotalRoundingStep(): number {
  const [step, setStep] = useState(0);
  useEffect(() => {
    let cancelled = false;
    getTaxSettings()
      .then((res) => {
        const raw = res?.data?.data?.total_rounding;
        const n = raw === "0.05" ? 0.05 : raw === "1" ? 1 : 0;
        if (!cancelled) setStep(n);
      })
      .catch(() => {
        if (!cancelled) setStep(0);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return step;
}

// Round Off amount that brings `base` to the nearest multiple of `step` (half up). 0 when no step.
export function roundOffFor(base: number, step: number): number {
  if (!step || step <= 0) return 0;
  const target = Math.round((base + Number.EPSILON) / step) * step;
  return Math.round((target - base + Number.EPSILON) * 100) / 100;
}
