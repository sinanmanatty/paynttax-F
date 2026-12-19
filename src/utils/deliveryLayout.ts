// Which block layout the delivery slip prints with, and its paper, from the saved print settings.
import { DELIVERY_PRESETS, cleanDeliveryTemplates, deliveryPresetBlocks, type DeliverySlipConfig } from "./deliverySlip";
import type { LayoutBlock, TokenFontSize } from "./tokenPrintProfiles";
import { papersFor } from "./tokenPrintProfiles";

type Saved = {
  deliveryLayout?: string;
  deliveryTemplateId?: string | null;
  deliveryTemplates?: unknown;
  thermalReceiptWidth?: string;
  thermalFontSize?: string;
  thermalHeaderText?: string;
};

export const DEFAULT_DELIVERY_PRESET = "standard";

/** Blocks of the chosen layout. Nothing saved, a deleted own layout or an unknown id fall back to the Standard slip. */
export function resolveDeliveryBlocks(saved: Saved | null | undefined): LayoutBlock[] {
  const layout = saved?.deliveryLayout;
  if (layout === "custom") {
    const own = cleanDeliveryTemplates(saved?.deliveryTemplates).find((t) => t.id === saved?.deliveryTemplateId);
    if (own) return own.blocks;
  } else if (layout && DELIVERY_PRESETS.some((p) => p.value === layout)) {
    return deliveryPresetBlocks(layout);
  }
  return deliveryPresetBlocks(DEFAULT_DELIVERY_PRESET);
}

/** Name of the layout the delivery slip prints with, for the settings rows. */
export function deliveryLayoutName(saved: Saved | null | undefined): string {
  const layout = saved?.deliveryLayout;
  if (layout === "custom") {
    const own = cleanDeliveryTemplates(saved?.deliveryTemplates).find((t) => t.id === saved?.deliveryTemplateId);
    if (own) return own.name;
  } else if (layout) {
    const preset = DELIVERY_PRESETS.find((p) => p.value === layout);
    if (preset) return preset.label;
  }
  return DELIVERY_PRESETS.find((p) => p.value === DEFAULT_DELIVERY_PRESET)?.label ?? "Standard slip";
}

/** Layout, paper width and font of the delivery slip: it follows the thermal receipt's paper width and font size. */
export function resolveDeliverySlip(saved: Saved | null | undefined): DeliverySlipConfig {
  const width = String(saved?.thermalReceiptWidth || "80mm").startsWith("58") ? "58mm" : "80mm";
  const size = (["small", "normal", "large"].includes(String(saved?.thermalFontSize)) ? saved?.thermalFontSize : "normal") as TokenFontSize;
  return {
    printable_mm: papersFor("same")[width]!.printableMm,
    font_size: size,
    company_name: String(saved?.thermalHeaderText || "").trim(),
    blocks: resolveDeliveryBlocks(saved),
  };
}
