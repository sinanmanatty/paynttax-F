import { describe, expect, it } from "vitest";
import { resolveRestaurantBillBlocks, restaurantBillLayoutName, usesRestaurantBillLayout } from "./restaurantBillLayout";

const own = { id: "r1", name: "Mine", blocks: [{ id: "items", type: "items" }, { id: "gt", type: "grand_total" }] };

const dineIn = () => resolveRestaurantBillBlocks({ restaurantBillLayout: "dine_in" }).map((b) => b.type);

describe("resolveRestaurantBillBlocks", () => {
  it("nothing saved, old classic or unknown: the Dine-in preset", () => {
    for (const saved of [undefined, {}, { restaurantBillLayout: "classic" }, { restaurantBillLayout: "nope" }]) {
      expect(resolveRestaurantBillBlocks(saved).map((b) => b.type)).toEqual(dineIn());
    }
  });
  it("a preset gives its blocks", () => {
    expect(resolveRestaurantBillBlocks({ restaurantBillLayout: "counter" }).some((b) => b.type === "token_big")).toBe(true);
  });
  it("custom gives the picked own layout; a missing or deleted one falls back to Dine-in", () => {
    expect(resolveRestaurantBillBlocks({ restaurantBillLayout: "custom", restaurantBillTemplateId: "r1", restaurantBillTemplates: [own] }).map((b) => b.type))
      .toEqual(["items", "grand_total"]);
    expect(resolveRestaurantBillBlocks({ restaurantBillLayout: "custom", restaurantBillTemplateId: "gone", restaurantBillTemplates: [own] }).map((b) => b.type)).toEqual(dineIn());
    expect(resolveRestaurantBillBlocks({ restaurantBillLayout: "custom", restaurantBillTemplateId: null, restaurantBillTemplates: [own] }).map((b) => b.type)).toEqual(dineIn());
  });
});

describe("usesRestaurantBillLayout", () => {
  it("every restaurant bill (has an order type) uses it; a retail bill never does", () => {
    expect(usesRestaurantBillLayout({}, { orderTypeLabel: "Dine In" })).toBe(true);
    expect(usesRestaurantBillLayout({ restaurantBillLayout: "classic" }, { orderTypeLabel: "Dine In" })).toBe(true);
    expect(usesRestaurantBillLayout({ restaurantBillLayout: "dine_in" }, {})).toBe(false);
    expect(usesRestaurantBillLayout({ restaurantBillLayout: "dine_in" }, undefined)).toBe(false);
  });
});

describe("restaurantBillLayoutName", () => {
  it("names a preset and an own layout; nothing saved or a missing own layout reads as the Dine-in default", () => {
    const def = restaurantBillLayoutName({ restaurantBillLayout: "dine_in" });
    expect(restaurantBillLayoutName(undefined)).toBe(def);
    expect(restaurantBillLayoutName({ restaurantBillLayout: "counter" })).toBe("Counter bill");
    expect(restaurantBillLayoutName({ restaurantBillLayout: "custom", restaurantBillTemplateId: "r1", restaurantBillTemplates: [own] })).toBe("Mine");
    expect(restaurantBillLayoutName({ restaurantBillLayout: "custom", restaurantBillTemplateId: "x", restaurantBillTemplates: [own] })).toBe(def);
  });
});
