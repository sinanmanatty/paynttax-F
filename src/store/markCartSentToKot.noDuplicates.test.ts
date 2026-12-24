import { beforeEach, describe, expect, it } from "vitest";
import { usePosOrderStore } from "./posOrderStore";

const dosa = { id: 1, product_name: "Masala Dosa", price: 80, tax_pct: 0 };

const total = (cart: { qty: number; rate: number }[]) =>
  cart.reduce((sum, l) => sum + l.qty * l.rate, 0);

describe("markCartSentToKot does not multiply same-product lines", () => {
  beforeEach(() => {
    usePosOrderStore.getState().resetOrder();
  });

  it("two unsent lines of one product map 1:1 to the two server items (no 2x2 fan-out)", () => {
    const store = usePosOrderStore.getState();
    // The same dish tapped twice is one line of 2, unless the first carries a kitchen note.
    store.addItem(dosa);
    store.setLineNote(usePosOrderStore.getState().cart[0].line_key, "Crispy");
    store.addItem(dosa);
    expect(usePosOrderStore.getState().cart).toHaveLength(2);

    store.markCartSentToKot(13, "KOT-0013", [
      { id: 21, product_id: 1, product_name: "Masala Dosa", qty: 1, rate: 80 },
      { id: 22, product_id: 1, product_name: "Masala Dosa", qty: 1, rate: 80 },
    ] as any);

    const cart = usePosOrderStore.getState().cart;
    expect(cart).toHaveLength(2);
    expect(cart.every((l) => l.sentToKot)).toBe(true);
    expect(cart.map((l) => l.kot_item_id).sort()).toEqual([21, 22]);
    expect(new Set(cart.map((l) => l.line_key)).size).toBe(2);
    expect(total(cart)).toBe(160);
  });

  it("the same dish tapped twice before sending is one line of 2", () => {
    const store = usePosOrderStore.getState();
    store.addItem(dosa);
    store.addItem(dosa);
    const cart = usePosOrderStore.getState().cart;
    expect(cart.map((l) => l.qty)).toEqual([2]);
    expect(total(cart)).toBe(160);
  });

  it("a second KOT round of the same product does not touch already-sent lines", () => {
    const store = usePosOrderStore.getState();
    store.addItem(dosa);
    store.markCartSentToKot(1, "KOT-1", [{ id: 31, product_id: 1, qty: 1, rate: 80 }] as any);
    store.addItem(dosa);
    store.markCartSentToKot(2, "KOT-2", [{ id: 32, product_id: 1, qty: 1, rate: 80 }] as any);

    const cart = usePosOrderStore.getState().cart;
    expect(cart.map((l) => l.kot_item_id)).toEqual([31, 32]);
    expect(total(cart)).toBe(160);
  });

  it("still honours a genuine backend split of ONE line into several items", () => {
    const store = usePosOrderStore.getState();
    store.addItem(dosa);
    store.updateQty(usePosOrderStore.getState().cart[0].line_key, 2); // qty 3
    store.markCartSentToKot(5, "KOT-5", [
      { id: 41, product_id: 1, qty: 1, rate: 60 },
      { id: 42, product_id: 1, qty: 2, rate: 80 },
    ] as any);

    const cart = usePosOrderStore.getState().cart;
    expect(cart).toHaveLength(2);
    expect(cart.map((l) => [l.kot_item_id, l.qty, l.rate])).toEqual([
      [41, 1, 60],
      [42, 2, 80],
    ]);
  });

  it("a duplicate-product pair next to a combo keeps combo components intact", () => {
    const store = usePosOrderStore.getState();
    store.addItem(dosa);
    store.addItem(dosa);
    store.addCombo(
      { id: 1, name: "BT Dosa Combo", price: 100, items: [{ product_id: 1, product_name: "Masala Dosa", qty: 1 }] } as any,
      1,
    );
    store.markCartSentToKot(9, "KOT-9", [
      { id: 51, product_id: 1, qty: 1, rate: 80 },
      { id: 52, product_id: 1, qty: 1, rate: 80 },
      { id: 53, product_id: 1, qty: 1, rate: 100, bundle_id: 1, bundle_name: "BT Dosa Combo", bundle_instance_id: "b1" },
    ] as any);

    const cart = usePosOrderStore.getState().cart;
    expect(cart).toHaveLength(3);
    expect(cart.filter((l) => !l.isComboComponent).map((l) => l.kot_item_id).sort()).toEqual([51, 52]);
    expect(cart.filter((l) => l.isComboComponent).map((l) => l.kot_item_id)).toEqual([53]);
  });
});
