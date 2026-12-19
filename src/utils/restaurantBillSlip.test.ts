import { describe, expect, it } from "vitest";

import {
  RESTAURANT_BLOCK_KINDS,
  RESTAURANT_BLOCK_TYPES,
  RESTAURANT_PRESETS,
  buildRestaurantBillHtml,
  cleanRestaurantTemplates,
  restaurantBlockHtml,
  restaurantPresetBlocks,
} from "./restaurantBillSlip";
import { restaurantSampleBill } from "./restaurantBillSample";

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const build = (preset: string, kind: Parameters<typeof restaurantSampleBill>[0]) =>
  buildRestaurantBillHtml(restaurantSampleBill(kind, "Spice Garden"), restaurantPresetBlocks(preset));

describe("restaurant bill presets", () => {
  it("every preset uses only known block kinds and has no duplicate ids", () => {
    for (const preset of RESTAURANT_PRESETS) {
      const blocks = restaurantPresetBlocks(preset.value);
      expect(blocks.length).toBeGreaterThan(3);
      for (const b of blocks) expect(RESTAURANT_BLOCK_TYPES.has(b.type)).toBe(true);
      expect(new Set(blocks.map((b) => b.id)).size).toBe(blocks.length);
    }
  });
  it("presets are copies: editing one never changes the next call", () => {
    const a = restaurantPresetBlocks("dine_in");
    a[0].visible = false;
    expect(restaurantPresetBlocks("dine_in")[0].visible).toBe(true);
  });
  it("every kind is unique except the repeatable ones", () => {
    const types = RESTAURANT_BLOCK_KINDS.map((k) => k.type);
    expect(new Set(types).size).toBe(types.length);
  });
});

describe("restaurant bill html", () => {
  it("dine-in bill shows table, covers, items, total and payment", () => {
    const t = text(build("dine_in", "dine_in"));
    expect(t).toContain("Spice Garden");
    expect(t).toContain("Order Type Dine In");
    expect(t).toContain("Table T4");
    expect(t).toContain("Covers 3");
    expect(t).toContain("Butter Chicken");
    expect(t).toContain("GRAND TOTAL");
    expect(t).toContain("INR 731.00");
    expect(t).toContain("Paid CASH");
  });
  it("counter bill leads with the big token and has no table", () => {
    const html = build("counter", "counter");
    expect(html).toContain('class="tok">T-17<');
    expect(text(html)).not.toContain("Table");
  });
  it("delivery bill shows address, rider and cash on delivery; online shows platform and Due", () => {
    const delivery = text(build("delivery", "delivery"));
    expect(delivery).toContain("Address 44 Hill View");
    expect(delivery).toContain("Rider Anil");
    expect(delivery).toContain("CASH ON DELIVERY");
    const online = text(build("delivery", "online"));
    expect(online).toContain("Platform Swiggy");
    expect(online).toContain("Platform Order ID SW-48213");
    expect(online).toContain("Due INR 731.00");
    expect(online).not.toContain("CREDIT");
  });
  it("combo and line discount print under the item; hideQty drops the column", () => {
    const data = { ...restaurantSampleBill("dine_in", "X") };
    data.items = [{ ...data.items![0], comboName: "Lunch Combo" }, ...data.items!.slice(1)];
    const html = restaurantBlockHtml({ id: "items", type: "items", visible: true }, data);
    expect(html).toContain("Combo: Lunch Combo");
    expect(html).toContain("Disc: -12.00");
    const noQty = restaurantBlockHtml({ id: "items", type: "items", visible: true, hideQty: true }, data);
    expect(noQty).not.toContain(">QTY<");
  });
  it("a hidden block and an empty block print nothing", () => {
    const blocks = restaurantPresetBlocks("dine_in").map((b) => (b.type === "table" ? { ...b, visible: false } : b));
    const html = buildRestaurantBillHtml(restaurantSampleBill("dine_in", "X"), blocks);
    expect(text(html)).not.toContain("Table");
    const noTable = restaurantBlockHtml({ id: "table", type: "table", visible: true }, { ...restaurantSampleBill("dine_in", "X"), tableName: undefined });
    expect(noTable).toBe("");
  });
  it("renamed label and own text are used; html in text is escaped", () => {
    const html = buildRestaurantBillHtml(restaurantSampleBill("dine_in", "X"), [
      { id: "table", type: "table", visible: true, label: "Seat" },
      { id: "text", type: "text", visible: true, text: "<b>Hi</b> & bye" },
    ]);
    expect(text(html)).toContain("Seat T4");
    expect(html).toContain("&lt;b&gt;Hi&lt;/b&gt; &amp; bye");
  });
  it("two parts marked sameRow share one line", () => {
    const html = buildRestaurantBillHtml(restaurantSampleBill("dine_in", "X"), [
      { id: "order_type", type: "order_type", visible: true },
      { id: "table", type: "table", visible: true, sameRow: true },
    ]);
    expect(html).toContain('class="row"');
  });
  it("logo only accepts an embedded image", () => {
    const logo = { id: "logo", type: "logo", visible: true };
    expect(restaurantBlockHtml(logo, {}, { logo: "https://evil.example/x.png" })).toBe("");
    expect(restaurantBlockHtml(logo, {}, { logo: "data:image/png;base64,AAAA" })).toContain("<img");
  });
  it("retail-style data with no order type still prints the common parts", () => {
    const data = { ...restaurantSampleBill("dine_in", "X"), orderTypeLabel: undefined, tableName: undefined };
    const t = text(buildRestaurantBillHtml(data, restaurantPresetBlocks("dine_in")));
    expect(t).toContain("GRAND TOTAL");
    expect(t).not.toContain("Order Type");
  });
});

describe("cleanRestaurantTemplates", () => {
  it("keeps valid layouts, drops unknown kinds, empty layouts and non-arrays", () => {
    const good = { id: "r1", name: "Mine", blocks: [{ id: "items", type: "items" }, { id: "x", type: "token_big" }, { id: "bad", type: "laundry_token" }] };
    const cleaned = cleanRestaurantTemplates([good, { id: "r2", name: "Empty", blocks: [{ type: "nope" }] }, { name: "no id", blocks: [] }]);
    expect(cleaned).toHaveLength(1);
    expect(cleaned[0].blocks.map((b) => b.type)).toEqual(["items", "token_big"]);
    expect(cleanRestaurantTemplates(undefined)).toEqual([]);
    expect(cleanRestaurantTemplates("x")).toEqual([]);
  });
  it("caps the number of layouts", () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ id: `r${i}`, name: "n", blocks: [{ type: "items" }] }));
    expect(cleanRestaurantTemplates(many)).toHaveLength(20);
  });
});
