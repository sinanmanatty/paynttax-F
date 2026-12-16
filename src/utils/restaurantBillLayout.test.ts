import { describe, expect, it } from "vitest";
import { resolveRestaurantBillBlocks, usesRestaurantBillLayout } from "./restaurantBillLayout";

const own = { id: "r1", name: "Mine", blocks: [{ id: "items", type: "items" }, { id: "gt", type: "grand_total" }] };

describe("resolveRestaurantBillBlocks", () => {
  it("nothing saved, classic or unknown: null (the shared thermal receipt)", () => {
    expect(resolveRestaurantBillBlocks(undefined)).toBeNull();
    expect(resolveRestaurantBillBlocks({})).toBeNull();
    expect(resolveRestaurantBillBlocks({ restaurantBillLayout: "classic" })).toBeNull();
    expect(resolveRestaurantBillBlocks({ restaurantBillLayout: "nope" })).toBeNull();
  });
  it("a preset gives its blocks", () => {
    const blocks = resolveRestaurantBillBlocks({ restaurantBillLayout: "counter" });
    expect(blocks?.some((b) => b.type === "token_big")).toBe(true);
  });
  it("custom gives the picked own layout; a missing or deleted one falls back to null", () => {
    expect(resolveRestaurantBillBlocks({ restaurantBillLayout: "custom", restaurantBillTemplateId: "r1", restaurantBillTemplates: [own] })?.map((b) => b.type))
      .toEqual(["items", "grand_total"]);
    expect(resolveRestaurantBillBlocks({ restaurantBillLayout: "custom", restaurantBillTemplateId: "gone", restaurantBillTemplates: [own] })).toBeNull();
    expect(resolveRestaurantBillBlocks({ restaurantBillLayout: "custom", restaurantBillTemplateId: null, restaurantBillTemplates: [own] })).toBeNull();
  });
});

describe("usesRestaurantBillLayout", () => {
  it("only a restaurant bill (has an order type) with a chosen layout", () => {
    expect(usesRestaurantBillLayout({ restaurantBillLayout: "dine_in" }, { orderTypeLabel: "Dine In" })).toBe(true);
    expect(usesRestaurantBillLayout({ restaurantBillLayout: "dine_in" }, {})).toBe(false);
    expect(usesRestaurantBillLayout({ restaurantBillLayout: "classic" }, { orderTypeLabel: "Dine In" })).toBe(false);
    expect(usesRestaurantBillLayout({ restaurantBillLayout: "dine_in" }, undefined)).toBe(false);
  });
});

import { CLASSIC_BILL_LABEL, restaurantBillLayoutName } from "./restaurantBillLayout";

describe("restaurantBillLayoutName", () => {
  it("names classic, a preset and an own layout; a missing own layout reads as classic", () => {
    expect(restaurantBillLayoutName(undefined)).toBe(CLASSIC_BILL_LABEL);
    expect(restaurantBillLayoutName({ restaurantBillLayout: "counter" })).toBe("Counter bill");
    expect(restaurantBillLayoutName({ restaurantBillLayout: "custom", restaurantBillTemplateId: "r1", restaurantBillTemplates: [own] })).toBe("Mine");
    expect(restaurantBillLayoutName({ restaurantBillLayout: "custom", restaurantBillTemplateId: "x", restaurantBillTemplates: [own] })).toBe(CLASSIC_BILL_LABEL);
  });
});
