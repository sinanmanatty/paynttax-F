import { describe, expect, it, vi } from "vitest";
import {
  CATALOG_LOAD_FAILED_MESSAGE,
  EMPTY_CURATED_MENU_MESSAGE,
  eligibleFavoriteIds,
  eligibleSections,
  emptyMenuMessage,
} from "./restaurantMenuEligibility";

const products = [{ id: 1 }, { id: 2 }, { id: 5 }]; // 5 = packaged/barcode product

describe("restaurant menu eligibility", () => {
  it("favorites only keep eligible products (packaged item stays)", () => {
    expect(eligibleFavoriteIds([5, 9, 1], products)).toEqual([5, 1]);
  });
  it("sections drop ineligible products, keep section and product order", () => {
    const out = eligibleSections(
      [
        { id: 1, section_name: "Drinks", product_ids: [5, 9, 2], items_count: 3 },
        { id: 2, section_name: "Empty", product_ids: [9], items_count: 1 },
      ],
      products,
    );
    expect(out.map((s) => s.id)).toEqual([1, 2]);
    expect(out[0].product_ids).toEqual([5, 2]);
    expect(out[0].items_count).toBe(2);
    expect(out[1].items_count).toBe(0);
  });
  it("empty curated menu shows a configuration message", () => {
    expect(emptyMenuMessage({ curationEnabled: true, catalogFailed: false, productCount: 0 })).toBe(EMPTY_CURATED_MENU_MESSAGE);
  });
  it("curation off or products present: no message", () => {
    expect(emptyMenuMessage({ curationEnabled: false, catalogFailed: false, productCount: 0 })).toBeNull();
    expect(emptyMenuMessage({ curationEnabled: true, catalogFailed: false, productCount: 3 })).toBeNull();
  });
  it("catalog load failure is reported, not hidden", () => {
    expect(emptyMenuMessage({ curationEnabled: true, catalogFailed: true, productCount: 0 })).toBe(CATALOG_LOAD_FAILED_MESSAGE);
  });
});

import { loadRestaurantCatalogSafe } from "./restaurantMenuEligibility";

describe("loadRestaurantCatalogSafe", () => {
  const ALL = { data: { data: [{ id: 1 }, { id: 2 }, { id: 3 }] } };
  const CURATED = { data: { data: [{ id: 2 }] } };
  const EMPTY = { data: { data: [] } };
  const mk = (o: any) => ({
    getCatalog: vi.fn(), getConfig: vi.fn(), getAllProducts: vi.fn().mockResolvedValue(ALL), emptyRows: EMPTY, ...o,
  });

  it("5. curation ON, catalog ok: only curated rows", async () => {
    const d = mk({ getCatalog: vi.fn().mockResolvedValue(CURATED) });
    const r = await loadRestaurantCatalogSafe<any>(d);
    expect(r.rows).toBe(CURATED);
    expect(d.getAllProducts).not.toHaveBeenCalled();
    expect(r.catalogFailed).toBe(false);
  });

  it("6. curation OFF, catalog fails: falls back to full ERP list", async () => {
    const d = mk({
      getCatalog: vi.fn().mockRejectedValue(new Error("500")),
      getConfig: vi.fn().mockResolvedValue({ data: { data: { enabled: false } } }),
    });
    const r = await loadRestaurantCatalogSafe<any>(d);
    expect(r.rows).toBe(ALL);
    expect(r.curationEnabled).toBe(false);
    expect(r.catalogFailed).toBe(false);
  });

  it("7. curation ON, catalog fails: empty + flagged, ERP list never fetched", async () => {
    const d = mk({
      getCatalog: vi.fn().mockRejectedValue(new Error("500")),
      getConfig: vi.fn().mockResolvedValue({ data: { data: { enabled: true } } }),
    });
    const r = await loadRestaurantCatalogSafe<any>(d);
    expect(r.rows).toBe(EMPTY);
    expect(r.catalogFailed).toBe(true);
    expect(r.curationEnabled).toBe(true);
    expect(d.getAllProducts).not.toHaveBeenCalled();
  });

  it("7b. catalog AND config fail: fail closed (setting unknown)", async () => {
    const d = mk({
      getCatalog: vi.fn().mockRejectedValue(new Error("500")),
      getConfig: vi.fn().mockRejectedValue(new Error("500")),
    });
    const r = await loadRestaurantCatalogSafe<any>(d);
    expect(r.rows).toBe(EMPTY);
    expect(r.catalogFailed).toBe(true);
    expect(d.getAllProducts).not.toHaveBeenCalled();
  });
});
