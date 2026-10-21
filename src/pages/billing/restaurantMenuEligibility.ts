// Pure helpers for Restaurant/Cafe POS menu eligibility. The catalog endpoint
// already returns only curated products when curation is on; these keep the
// favorites / custom-section lists and the empty state consistent with it.

export const EMPTY_CURATED_MENU_MESSAGE =
  "Restaurant menu is empty. Add products in KOT Masters > Restaurant Menu, or turn off menu curation.";
export const CATALOG_LOAD_FAILED_MESSAGE =
  "Could not load the restaurant menu. Check the connection and reload.";

type Idish = { id: number };
type SectionLike = { product_ids: number[]; items_count: number };

export function eligibleFavoriteIds(favoriteIds: number[], products: Idish[]): number[] {
  const ok = new Set(products.map((p) => p.id));
  return favoriteIds.filter((id) => ok.has(id));
}

// Keeps section order and each section's configured product order.
export function eligibleSections<T extends SectionLike>(sections: T[], products: Idish[]): T[] {
  const ok = new Set(products.map((p) => p.id));
  return sections.map((s) => {
    const ids = (s.product_ids ?? []).filter((id) => ok.has(id));
    return { ...s, product_ids: ids, items_count: ids.length };
  });
}

export function emptyMenuMessage(args: {
  curationEnabled: boolean;
  catalogFailed: boolean;
  productCount: number;
}): string | null {
  if (args.catalogFailed) return CATALOG_LOAD_FAILED_MESSAGE;
  if (args.curationEnabled && args.productCount === 0) return EMPTY_CURATED_MENU_MESSAGE;
  return null;
}

export type CatalogLoadResult<T> = { rows: T; curationEnabled: boolean; catalogFailed: boolean };

// Loads the Restaurant POS catalog. The catalog endpoint itself applies curation.
// If it errors, the full ERP list is used ONLY when the curation setting was
// positively read as OFF; with curation ON (or the setting unreadable) the menu
// fails closed so the whole ERP catalog is never exposed.
export async function loadRestaurantCatalogSafe<T>(deps: {
  getCatalog: () => Promise<T>;
  getConfig: () => Promise<{ data?: { data?: { enabled?: boolean } } } | null>;
  getAllProducts: () => Promise<T>;
  emptyRows: T;
}): Promise<CatalogLoadResult<T>> {
  try {
    return { rows: await deps.getCatalog(), curationEnabled: false, catalogFailed: false };
  } catch {
    const cfg = await deps.getConfig().catch(() => null);
    const enabled = cfg?.data?.data?.enabled;
    if (enabled === false) {
      return { rows: await deps.getAllProducts(), curationEnabled: false, catalogFailed: false };
    }
    return { rows: deps.emptyRows, curationEnabled: enabled === true, catalogFailed: true };
  }
}
