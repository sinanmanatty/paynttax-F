/**
 * Built-in thermal receipt layouts.
 *
 * Real prints go through THERMAL_RECEIPT_PRINT_CSS (utils/printPage.ts), which
 * prints everything black and bold in one base size. The layouts therefore
 * differ in how item lines are arranged, not in fonts or colours.
 *
 * Six earlier presets were replaced by these two. Tenants may still have
 * thermal_template_3..6 saved; those ids keep working through LEGACY_IDS.
 */
export type ThermalVariantId = "thermal_template_1" | "thermal_template_2" | "thermal_template_7" | "thermal_template_8"
  | "thermal_template_9" | "thermal_template_10" | "thermal_template_11";

/** "retail": name line, then qty x rate and amount (also used on 58mm).
 *  "column": numbered name line, then Qty / Rate / Amount columns. */
export type ThermalLayout = "retail" | "column" | "supermarket" | "plain" | "compact" | "gst" | "big";

export type ThermalVariant = {
  id: ThermalVariantId;
  label: string;
  layout: ThermalLayout;
};

export const THERMAL_VARIANTS: Record<ThermalVariantId, ThermalVariant> = {
  thermal_template_1: { id: "thermal_template_1", label: "Retail Pro", layout: "retail" },
  thermal_template_2: { id: "thermal_template_2", label: "Column Pro", layout: "column" },
  // Ids 3-6 belong to removed presets (see LEGACY_IDS).
  thermal_template_7: { id: "thermal_template_7", label: "Supermarket", layout: "supermarket" },
  thermal_template_8: { id: "thermal_template_8", label: "Plain Text", layout: "plain" },
  thermal_template_9: { id: "thermal_template_9", label: "Compact", layout: "compact" },
  thermal_template_10: { id: "thermal_template_10", label: "GST Invoice", layout: "gst" },
  thermal_template_11: { id: "thermal_template_11", label: "Big Total", layout: "big" },
};

const LEGACY_IDS: Record<string, ThermalVariantId> = {
  thermal_template_3: "thermal_template_2", // Tax Invoice
  thermal_template_4: "thermal_template_2", // Boxed
  thermal_template_5: "thermal_template_1", // Retail
  thermal_template_6: "thermal_template_1", // Restaurant
};

/** Unknown or missing id = Retail Pro (the default preset). */
export function thermalVariant(id?: string | null): ThermalVariant {
  const key = id ?? "";
  return (
    THERMAL_VARIANTS[key as ThermalVariantId] ??
    THERMAL_VARIANTS[LEGACY_IDS[key] ?? "thermal_template_1"]
  );
}

const SUPERMARKET_CATEGORIES = ["SUPERMARKET", "HYPERMARKET", "GROCERY"];

/** Preset a shop prints with. An explicit pick wins; supermarket-type shops
 *  that never picked one get the Supermarket layout. */
export function thermalPresetId(
  picked: { kind: string; key?: string },
  saved: string | null | undefined,
  businessCategory: string | null | undefined,
): string | null | undefined {
  if (picked.kind === "builtin") return picked.key;
  const untouched = !saved || saved === "thermal_template_1";
  return untouched && SUPERMARKET_CATEGORIES.includes(businessCategory ?? "") ? "thermal_template_7" : saved;
}
