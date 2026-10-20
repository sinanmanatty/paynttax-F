import type { Bundle } from "./bundleService";

export const COMBOS_CATEGORY_KEY = "__pos_combos__";

export function searchActiveBundles(bundles: Bundle[], search: string): Bundle[] {
  const term = search.trim().toLowerCase();
  return bundles.filter((bundle) => bundle.is_active &&
    [bundle.name, bundle.barcode].some((value) => value.toLowerCase().includes(term)));
}
