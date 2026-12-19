// Which block layout the kitchen ticket prints with, from the saved print settings.
import { KOT_PRESETS, cleanKotTemplates, kotPresetBlocks } from "./kotSlip";
import type { LayoutBlock } from "./tokenPrintProfiles";

type Saved = {
  kotLayout?: string;
  kotTemplateId?: string | null;
  kotTemplates?: unknown;
};

export const DEFAULT_KOT_PRESET = "standard";

/** Blocks of the chosen layout. Nothing saved, a deleted own layout or an unknown id fall back to the Standard ticket,
 *  so a kitchen ticket always prints. */
export function resolveKotBlocks(saved: Saved | null | undefined): LayoutBlock[] {
  const layout = saved?.kotLayout;
  if (layout === "custom") {
    const own = cleanKotTemplates(saved?.kotTemplates).find((t) => t.id === saved?.kotTemplateId);
    if (own) return own.blocks;
  } else if (layout && KOT_PRESETS.some((p) => p.value === layout)) {
    return kotPresetBlocks(layout);
  }
  return kotPresetBlocks(DEFAULT_KOT_PRESET);
}

/** Name of the layout the kitchen ticket prints with, for the settings rows. */
export function kotLayoutName(saved: Saved | null | undefined): string {
  const layout = saved?.kotLayout;
  if (layout === "custom") {
    const own = cleanKotTemplates(saved?.kotTemplates).find((t) => t.id === saved?.kotTemplateId);
    if (own) return own.name;
  } else if (layout) {
    const preset = KOT_PRESETS.find((p) => p.value === layout);
    if (preset) return preset.label;
  }
  return KOT_PRESETS.find((p) => p.value === DEFAULT_KOT_PRESET)?.label ?? "Standard ticket";
}
