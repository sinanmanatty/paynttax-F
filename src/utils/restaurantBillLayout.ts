// Which block layout a restaurant / cafe bill prints with, from the saved print settings.
import type { InvoiceTemplateProps } from "../components/print/templates/invoice/invoiceTemplateTypes";
import { RESTAURANT_PRESETS, cleanRestaurantTemplates, restaurantPresetBlocks } from "./restaurantBillSlip";
import type { LayoutBlock } from "./tokenPrintProfiles";

type Saved = {
  restaurantBillLayout?: string;
  restaurantBillTemplateId?: string | null;
  restaurantBillTemplates?: unknown;
};

/** Blocks of the chosen layout, or null for "classic" (the shared thermal receipt) and for a pick that
 *  can no longer be found (a deleted own layout), so a bill always prints. */
export function resolveRestaurantBillBlocks(saved: Saved | null | undefined): LayoutBlock[] | null {
  const layout = saved?.restaurantBillLayout;
  if (!layout || layout === "classic") return null;
  if (layout === "custom") {
    return cleanRestaurantTemplates(saved?.restaurantBillTemplates).find((t) => t.id === saved?.restaurantBillTemplateId)?.blocks ?? null;
  }
  return RESTAURANT_PRESETS.some((p) => p.value === layout) ? restaurantPresetBlocks(layout) : null;
}

/** Only a restaurant bill (the snapshot carries an order type) uses the restaurant layout. */
export function usesRestaurantBillLayout(
  saved: Saved | null | undefined,
  data: Pick<Partial<InvoiceTemplateProps>, "orderTypeLabel"> | null | undefined,
): boolean {
  return Boolean(data?.orderTypeLabel) && resolveRestaurantBillBlocks(saved) !== null;
}

export const CLASSIC_BILL_LABEL = "Classic (shared thermal receipt)";

/** Name of the layout a restaurant bill prints with, for the settings rows. */
export function restaurantBillLayoutName(saved: Saved | null | undefined): string {
  const layout = saved?.restaurantBillLayout;
  if (!layout || layout === "classic") return CLASSIC_BILL_LABEL;
  if (layout === "custom") {
    return cleanRestaurantTemplates(saved?.restaurantBillTemplates).find((t) => t.id === saved?.restaurantBillTemplateId)?.name ?? CLASSIC_BILL_LABEL;
  }
  return RESTAURANT_PRESETS.find((p) => p.value === layout)?.label ?? CLASSIC_BILL_LABEL;
}
