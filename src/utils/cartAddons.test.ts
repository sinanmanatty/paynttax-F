import { beforeEach, describe, expect, it } from "vitest";
import { usePosOrderStore } from "../store/posOrderStore";
import { buildKotItems } from "../pages/billing/restaurantOrderMeta";
import { nestKotItems } from "./cartAddons";
import { buildKitchenTicketItemsFromKot, buildKotCancelItems } from "./kotTicketLines";
import { buildKotTicketsHtml } from "./kotPrint";
import { DEFAULT_KOT_PRINT } from "./kotPrintProfile";
import { kotPresetBlocks } from "./kotSlip";
import { addAddons, addDishWithAddons, addToCart, changeLineQty, removeCartLine } from "../pages/waiter/waiterCart";

const burger = { id: 1, name: "Burger", price: 10 };
const cheese = { id: 2, name: "Cheese", price: 3 };
const fries = { id: 3, name: "Fries", price: 4 };
const store = () => usePosOrderStore.getState();
const posLines = () => store().cart.map((l) => [l.product_name, l.qty, Boolean(l.parent_key)]);

describe("add-ons in the POS cart", () => {
  beforeEach(() => store().resetOrder());

  it("follow the quantity of their dish, and go with it", () => {
    store().addItem(burger);
    store().addItem(burger);
    const dish = store().cart[0].line_key;
    store().addAddons(dish, [cheese, fries]);
    expect(posLines()).toEqual([["Burger", 2, false], ["Cheese", 2, true], ["Fries", 2, true]]);
    store().updateQty(dish, 1);
    store().updateQty(store().cart[1].line_key, 1); // double cheese on each plate
    expect(posLines()).toEqual([["Burger", 3, false], ["Cheese", 6, true], ["Fries", 3, true]]);
    store().updateQty(dish, -1);
    expect(posLines()[1]).toEqual(["Cheese", 4, true]);
    store().removeLine(dish);
    expect(store().cart).toEqual([]);
  });

  it("can go on one plate of several, and the next plain burger does not join the one with cheese", () => {
    store().addItem(burger);
    store().addItem(burger);
    store().addAddons(store().cart[0].line_key, [cheese], true);
    expect(posLines()).toEqual([["Burger", 1, false], ["Burger", 1, false], ["Cheese", 1, true]]);
    store().addItem(burger);
    expect(posLines()).toEqual([["Burger", 2, false], ["Burger", 1, false], ["Cheese", 1, true]]);
  });

  it("are sent with their dish's key, and come back linked after the send and after a resume", () => {
    store().addDishWithAddons(burger, [cheese]);
    store().addItem(cheese); // a plain cheese of its own
    const [dish, addon, plain] = buildKotItems(store().cart);
    expect(addon).toMatchObject({ product_id: 2, parent_line_key: dish.line_key });
    expect(addon.line_key).toBeUndefined();
    expect(plain.parent_line_key).toBeUndefined();
    const items = [
      { id: 11, product_id: 1, product_name: "Burger", qty: 1, rate: 10, parent_line_id: null },
      { id: 12, product_id: 2, product_name: "Cheese", qty: 1, rate: 3, parent_line_id: 11 },
      { id: 13, product_id: 2, product_name: "Cheese", qty: 1, rate: 3, parent_line_id: null },
    ];
    const linked = () => store().cart.map((l) => (l.parent_key ? store().cart.find((d) => d.line_key === l.parent_key)?.kot_item_id : null));
    store().markCartSentToKot(5, "KOT-5", items);
    expect(linked()).toEqual([null, 11, null]);
    store().resumeKot({ id: 5, kot_no: "KOT-5", items }, null);
    expect(linked()).toEqual([null, 11, null]);
    store().resumeTableKots([{ id: 5, kot_no: "KOT-5", items: [{ ...items[0], line_status: "cancelled" }, items[1]] }], null);
    expect(linked()).toEqual([null]); // the dish is gone: the add-on stands alone and is still billed
  });
});

describe("add-ons in the waiter cart", () => {
  it("behave the same", () => {
    let cart = addDishWithAddons(addToCart([], burger), burger, [cheese]);
    expect(cart.map((l) => [l.product_name, l.qty])).toEqual([["Burger", 1], ["Burger", 1], ["Cheese", 1]]);
    cart = changeLineQty(cart, cart[1].key, 2);
    expect(cart.map((l) => l.qty)).toEqual([1, 3, 3]);
    cart = addAddons(cart, cart[1].key, [cheese], true);
    expect(cart.map((l) => [l.product_name, l.qty])).toEqual([["Burger", 1], ["Burger", 2], ["Cheese", 2], ["Burger", 1], ["Cheese", 2]]);
    expect(removeCartLine(cart, cart[1].key).map((l) => l.qty)).toEqual([1, 1, 2]);
  });
});

describe("add-ons on the kitchen ticket", () => {
  const kot = [
    { id: 1, product_name: "Burger", qty: 1, kitchen_id: 1 },
    { id: 2, product_name: "Coke", qty: 1, kitchen_id: null, requires_kitchen: false, parent_line_id: 1 },
    { id: 3, product_name: "Soup", qty: 1, kitchen_id: 1 },
    { id: 4, product_name: "Cheese", qty: 1, kitchen_id: 1, parent_line_id: 1 },
    { id: 5, product_name: "Fries", qty: 1, kitchen_id: 2, parent_line_id: 1 },
  ];

  it("stand under their dish on its station's ticket; the other half is named", () => {
    expect(nestKotItems(kot).map((n) => n.line.product_name)).toEqual(["Burger", "Coke", "Cheese", "Fries", "Soup"]);
    const lines = buildKitchenTicketItemsFromKot(kot);
    expect(lines.map((l) => l.product_name)).toEqual(["Burger", "Cheese", "Soup", "Fries"]);
    expect(lines[0].other_addons).toEqual(["1 x Coke", "1 x Fries"]);
    expect([lines[1].is_addon, lines[3].is_addon, lines[3].addon_of]).toEqual([true, undefined, "Burger"]);
    for (const cfg of [DEFAULT_KOT_PRINT, { ...DEFAULT_KOT_PRINT, blocks: kotPresetBlocks("standard") }]) {
      const html = buildKotTicketsHtml({ kot_no: "K1", items: lines }, cfg, { 1: "Grill", 2: "Fryer" });
      expect(html).toMatch(/addon">\+ <b>1 x<\/b> Cheese/);
      expect(html).toContain("With 1 x Coke, 1 x Fries");
      expect(html).toContain("Add-on of Burger");
    }
  });

  it("the cancellation slip of a dish names the add-ons voided with it", () => {
    const after = kot.map((l) => (l.id === 1 || l.id === 4 ? { ...l, line_status: "cancelled" } : l));
    expect(buildKotCancelItems({ items: after }, 1).map((l) => l.product_name)).toEqual(["Burger", "Cheese"]);
  });
});
