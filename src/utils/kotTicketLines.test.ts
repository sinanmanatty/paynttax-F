import { describe, expect, it } from "vitest";
import { usePosOrderStore } from "../store/posOrderStore";
import { buildKitchenTicketItems, buildKitchenTicketItemsFromKot, buildKotCancelItems, buildKotReprintItems } from "./kotTicketLines";

const none = new Set<number>();
const names = (r: { product_name?: string }[]) => r.map((x) => x.product_name);

const burger = { product_id: 1, product_name: "Burger", qty: 2 };
const water = { product_id: 2, product_name: "Water", qty: 1 };

describe("kitchen ticket lines", () => {
  it("kitchen-only KOT prints every line", () => {
    expect(names(buildKitchenTicketItemsFromKot([
      { ...burger, requires_kitchen: true }, { product_name: "Fries", qty: 1, requires_kitchen: true },
    ]))).toEqual(["Burger", "Fries"]);
  });
  it("mixed KOT prints only kitchen lines", () => {
    expect(names(buildKitchenTicketItemsFromKot([
      { ...burger, requires_kitchen: true }, { ...water, requires_kitchen: false },
    ]))).toEqual(["Burger"]);
  });
  it("direct-only KOT has nothing for the kitchen", () => {
    expect(buildKitchenTicketItemsFromKot([{ ...water, requires_kitchen: false }])).toEqual([]);
  });
  it("legacy KOT lines without a snapshot print (default kitchen)", () => {
    expect(names(buildKitchenTicketItemsFromKot([burger, water]))).toEqual(["Burger", "Water"]);
  });
  it("fee lines never print", () => {
    expect(buildKitchenTicketItems([{ ...burger, isFeeLine: true }], none)).toEqual([]);
  });
  it("curated-menu product (no snapshot yet) falls back to the product setting", () => {
    expect(names(buildKitchenTicketItems([burger, water], new Set([2])))).toEqual(["Burger"]);
  });
  it("snapshot wins over a later product edit, both directions", () => {
    // water sent as direct, product later switched to requires_kitchen=true: still excluded
    expect(buildKitchenTicketItems([{ ...water, requires_kitchen: false }], none)).toEqual([]);
    // burger sent to kitchen, product later switched to direct: still printed
    expect(names(buildKitchenTicketItems([{ ...burger, requires_kitchen: true }], new Set([1])))).toEqual(["Burger"]);
  });
});

describe("cart snapshot through the order store (reprint / resume)", () => {
  const prod = (id: number, name: string, direct = false) =>
    ({ id, product_name: name, price: 10, tax_pct: 0, ...(direct ? { requires_kitchen: false } : {}) });

  it("add -> send stamps the server snapshot; reprint of the cart excludes the direct line", () => {
    const st = usePosOrderStore.getState();
    st.resetOrder();
    st.addItem(prod(1, "Burger"));
    st.addItem(prod(2, "Water", true));
    st.markCartSentToKot(5, "KOT-5", [
      { id: 11, product_id: 1, product_name: "Burger", qty: 1, rate: 10, requires_kitchen: true },
      { id: 12, product_id: 2, product_name: "Water", qty: 1, rate: 10, requires_kitchen: false },
    ] as any);
    const cart = usePosOrderStore.getState().cart;
    expect(cart.find((l) => l.product_id === 2)?.requires_kitchen).toBe(false);
    expect(names(buildKitchenTicketItems(cart, none))).toEqual(["Burger"]);
  });

  it("resume restores the snapshot from the KOT line, ignoring today's product setting", () => {
    const st = usePosOrderStore.getState();
    st.resetOrder();
    st.resumeKot({
      id: 9, kot_no: "K9",
      items: [
        { id: 1, product_id: 1, product_name: "Burger", qty: 1, billed_qty: 0, rate: 10, requires_kitchen: true },
        { id: 2, product_id: 2, product_name: "Water", qty: 1, billed_qty: 0, rate: 10, requires_kitchen: false },
      ],
    }, null);
    const cart = usePosOrderStore.getState().cart;
    // product master now says Water requires kitchen (id 2 not in direct set) -> still excluded
    expect(names(buildKitchenTicketItems(cart, none))).toEqual(["Burger"]);
  });

  it("resumeTableKots restores snapshots across rounds", () => {
    const st = usePosOrderStore.getState();
    st.resetOrder();
    st.resumeTableKots([
      { id: 1, kot_no: "K1", items: [{ id: 1, product_id: 2, product_name: "Water", qty: 1, billed_qty: 0, rate: 10, requires_kitchen: false }] },
      { id: 2, kot_no: "K2", items: [{ id: 2, product_id: 1, product_name: "Burger", qty: 1, billed_qty: 0, rate: 10, requires_kitchen: true }] },
    ], null);
    expect(names(buildKitchenTicketItems(usePosOrderStore.getState().cart, none))).toEqual(["Burger"]);
  });
});

describe("KOT reprint = that KOT's own kitchen lines", () => {
  const round1 = { id: 1, items: [
    { product_id: 1, product_name: "Burger", qty: 2, unit: "Nos", specification: "no onion", requires_kitchen: true, line_status: "pending" },
    { product_id: 2, product_name: "Water", qty: 1, requires_kitchen: false, line_status: "completed" },
  ] };

  it("prints only that KOT's kitchen lines with original qty and kitchen note", () => {
    expect(buildKotReprintItems(round1)).toEqual([
      { product_name: "Burger", product_code: undefined, qty: 2, unit: "Nos", bundle_name: undefined, specification: "no onion", kitchen_id: null },
    ]);
  });
  it("other rounds in the cart never leak in (reprint reads the KOT, not the cart)", () => {
    const store = usePosOrderStore.getState();
    store.resetOrder();
    store.addItem({ id: 9, product_name: "Pizza", price: 10, tax_pct: 0 });
    expect(names(buildKotReprintItems(round1))).toEqual(["Burger"]);
  });
  it("carries the kitchen station of each line so the ticket can be split per station", () => {
    const items = [{ product_name: "Tikka", qty: 1, kitchen_id: 3 }, { product_name: "Tea", qty: 1 }];
    expect(buildKotReprintItems({ items }).map((i) => i.kitchen_id)).toEqual([3, null]);
  });
  it("direct-only KOT -> nothing to print", () => {
    expect(buildKotReprintItems({ items: [round1.items[1]] })).toEqual([]);
  });
  it("cancelled lines are not reprinted; missing KOT is empty", () => {
    expect(buildKotReprintItems({ items: [{ ...round1.items[0], line_status: "cancelled" }] })).toEqual([]);
    expect(buildKotReprintItems(null)).toEqual([]);
  });
  it("snapshot beats later product edits (no product lookup involved)", () => {
    expect(names(buildKotReprintItems({ items: [{ product_id: 2, product_name: "Water", qty: 1, requires_kitchen: true }] }))).toEqual(["Water"]);
  });
  it("cancellation slip: the whole KOT without lines voided before, or just the voided line; never direct-service", () => {
    const items = [
      { id: 1, ...burger, requires_kitchen: true, line_status: "completed" },
      { id: 2, product_name: "Fries", qty: 1, requires_kitchen: true, line_status: "cancelled" },
      { id: 3, ...water, requires_kitchen: false, line_status: "completed" },
    ];
    expect(names(buildKotCancelItems({ items }))).toEqual(["Burger"]);
    expect(names(buildKotCancelItems({ items }, 2))).toEqual(["Fries"]);
    expect(buildKotCancelItems({ items }, 3)).toEqual([]);
    expect(buildKotCancelItems(undefined)).toEqual([]);
  });
});
