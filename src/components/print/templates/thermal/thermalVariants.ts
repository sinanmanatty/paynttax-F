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
export type ThermalVariantId = "thermal_template_1" | "thermal_template_2";

/** "retail": name line, then qty x rate and amount (also used on 58mm).
 *  "column": numbered name line, then Qty / Rate / Amount columns. */
export type ThermalLayout = "retail" | "column";

export type ThermalVariant = {
  id: ThermalVariantId;
  label: string;
  layout: ThermalLayout;
};

export const THERMAL_VARIANTS: Record<ThermalVariantId, ThermalVariant> = {
  thermal_template_1: { id: "thermal_template_1", label: "Retail Pro", layout: "retail" },
  thermal_template_2: { id: "thermal_template_2", label: "Column Pro", layout: "column" },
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
