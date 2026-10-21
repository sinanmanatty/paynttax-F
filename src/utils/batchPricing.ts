import type { TaxMode } from "./taxCalculation";
import { round4 } from "./taxCalculation";

export interface BatchPricingSource {
  tax_excl_rate?: number | string | null;
  tax_incl_rate?: number | string | null;
  msp?: number | string | null;
  purchase_cost?: number | string | null;
}

export interface ProductPricingSource {
  price?: number | string | null;
  selling_price_exc_tax?: number | string | null;
  selling_price_inc_tax?: number | string | null;
  min_selling_rate?: number | string | null;
  max_selling_rate?: number | string | null;
  tax_pct?: number | string | null;
}

export interface ResolvedBatchPricing {
  rate: number;
  price: number;
  isBatchRate: boolean;
  effectiveMsp: number;
  maxSellingRate: number;
  belowMsp: boolean;
  aboveMaxRate: boolean;
}

/**
 * Authoritatively resolves selling price and rate for a product line
 * with optional batch selection, respecting:
 * 1. Batch selling rate (authoritative when configured on batch)
 * 2. Product price fallback (only when batch rate is absent or 0)
 * 3. Tax mode (exclusive vs inclusive)
 * 4. Preserves below-cost sales policies without silent clamping
 * 5. Provides transparent MSP / Max Selling Rate advisory metadata
 */
export function resolveBatchPrice(
  batch: BatchPricingSource | null | undefined,
  product: ProductPricingSource | null | undefined,
  taxMode: TaxMode = "exclusive",
): ResolvedBatchPricing {
  const taxPct = Number(product?.tax_pct || 0) || 0;
  const taxMultiplier = 1 + taxPct / 100;

  const batchExcl = Number(batch?.tax_excl_rate || 0);
  const batchIncl = Number(batch?.tax_incl_rate || 0);

  const prodPrice = Number(product?.price || 0);
  const prodExcl = Number(product?.selling_price_exc_tax || 0);
  const prodIncl = Number(product?.selling_price_inc_tax || 0);

  let candidate = 0;
  let isBatchRate = false;

  if (taxMode === "inclusive") {
    if (batchIncl > 0) {
      candidate = batchIncl;
      isBatchRate = true;
    } else if (batchExcl > 0) {
      candidate = batchExcl * taxMultiplier;
      isBatchRate = true;
    } else if (prodIncl > 0) {
      candidate = prodIncl;
    } else if (prodExcl > 0) {
      candidate = prodExcl * taxMultiplier;
    } else {
      candidate = prodPrice;
    }
  } else {
    // "exclusive" mode (standard POS mode)
    if (batchExcl > 0) {
      candidate = batchExcl;
      isBatchRate = true;
    } else if (batchIncl > 0) {
      candidate = batchIncl / taxMultiplier;
      isBatchRate = true;
    } else if (prodExcl > 0) {
      candidate = prodExcl;
    } else if (prodIncl > 0) {
      candidate = prodIncl / taxMultiplier;
    } else {
      candidate = prodPrice;
    }
  }

  // Minimum Selling Price (MSP) & Maximum Selling Rate metadata
  // Explicitly NOT silently clamped to preserve merchant configuration and below-cost sales policy.
  const batchMsp = Number(batch?.msp || 0);
  const prodMsp = Number(product?.min_selling_rate || 0);
  const effectiveMsp = batchMsp > 0 ? batchMsp : prodMsp;
  const maxSellingRate = Number(product?.max_selling_rate || 0);

  const finalRate = round4(candidate);

  const mspThreshold = taxMode === "inclusive" ? effectiveMsp * taxMultiplier : effectiveMsp;
  const maxCeiling = taxMode === "inclusive"
    ? maxSellingRate
    : (taxMultiplier > 0 && maxSellingRate > 0 ? maxSellingRate / taxMultiplier : maxSellingRate);

  const belowMsp = effectiveMsp > 0 && finalRate < mspThreshold;
  const aboveMaxRate = maxSellingRate > 0 && finalRate > maxCeiling;

  return {
    rate: finalRate,
    price: finalRate,
    isBatchRate,
    effectiveMsp,
    maxSellingRate,
    belowMsp,
    aboveMaxRate,
  };
}
