// Types for LandedCostSection.jsx (UOM v3 S11: same-bill landed costs on a purchase).
import type { ReactElement } from "react";

export interface LandedCharge {
  charge_type: string;
  basis: string;
  amount: number | string;
  description?: string;
  [key: string]: unknown;
}

export interface LandedCostSectionProps {
  charges: LandedCharge[];
  onChange: (charges: LandedCharge[]) => void;
  getItems: () => readonly object[];
  taxMode?: string;
  locked?: boolean;
  onAvailabilityChange?: (available: boolean) => void;
  /** Keep mounted (availability still reported) but render nothing until there are charges. */
  hidden?: boolean;
  /** Narrow layout for use inside the totals box. */
  compact?: boolean;
}

export function landedChargesTotal(charges: LandedCharge[] | null | undefined): number;
export function chargeErrors(charges: LandedCharge[] | null | undefined): (string | null)[];
export function previewLines(items: readonly object[] | null | undefined, taxMode?: string): Record<string, unknown>[];

export default function LandedCostSection(props: LandedCostSectionProps): ReactElement | null;
