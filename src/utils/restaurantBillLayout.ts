// Which block layout a restaurant / cafe bill prints with, from the saved print settings.
import type { InvoiceTemplateProps } from "../components/print/templates/invoice/invoiceTemplateTypes";
import { RESTAURANT_PRESETS, cleanRestaurantTemplates, restaurantPresetBlocks } from "./restaurantBillSlip";
import type { LayoutBlock } from "./tokenPrintProfiles";

type Saved = {
  restaurantBillLayout?: string;
  restaurantBillTemplateId?: string | null;
  restaurantBillTemplates?: unknown;
};

export const DEFAULT_BILL_PRESET = "dine_in";

/** Blocks of the chosen layout. Nothing saved (or the old "classic" value), a deleted own layout or an unknown
 *  id fall back to the Dine-in preset, so a restaurant bill always prints with a restaurant layout. */
export function resolveRestaurantBillBlocks(saved: Saved | null | undefined, orderType?: string | null): LayoutBlock[] {
  const layout = saved?.restaurantBillLayout;
  if (layout === "custom") {
    const own = cleanRestaurantTemplates(saved?.restaurantBillTemplates).find((t) => t.id === saved?.restaurantBillTemplateId);
    if (own) return own.blocks;
  } else if (layout && RESTAURANT_PRESETS.some((p) => p.value === layout)) {
    return restaurantPresetBlocks(layout);
  }
  return restaurantPresetBlocks(defaultPresetFor(orderType));
}

/** Nothing chosen: the order type picks the layout, so a Takeaway bill shows its token and a Delivery bill its address. */
export function defaultPresetFor(orderType?: string | null): string {
  if (orderType === "Takeaway") return "counter";
  if (orderType === "Delivery" || orderType === "Online") return "delivery";
  return DEFAULT_BILL_PRESET;
}

/** Only a restaurant bill (the snapshot carries an order type) uses the restaurant layout. */
export function usesRestaurantBillLayout(
  saved: Saved | null | undefined,
  data: Pick<Partial<InvoiceTemplateProps>, "orderTypeLabel"> | null | undefined,
): boolean {
  void saved;
  return Boolean(data?.orderTypeLabel);
}

/** Name of the layout a restaurant bill prints with, for the settings rows. */
export function restaurantBillLayoutName(saved: Saved | null | undefined): string {
  const layout = saved?.restaurantBillLayout;
  if (layout === "custom") {
    const own = cleanRestaurantTemplates(saved?.restaurantBillTemplates).find((t) => t.id === saved?.restaurantBillTemplateId);
    if (own) return own.name;
  } else if (layout) {
    const preset = RESTAURANT_PRESETS.find((p) => p.value === layout);
    if (preset) return preset.label;
  }
  return RESTAURANT_PRESETS.find((p) => p.value === DEFAULT_BILL_PRESET)?.label ?? "Dine-in bill";
}
