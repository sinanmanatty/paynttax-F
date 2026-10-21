import { describe, expect, it } from "vitest";
import { countUnsentKitchenLines, hasSendableUnsentLines } from "./kotEligibility";
import { usePosOrderStore } from "../store/posOrderStore";

describe("hasSendableUnsentLines", () => {
  it("empty cart and all-sent cart: not sendable", () => {
    expect(hasSendableUnsentLines([])).toBe(false);
    expect(hasSendableUnsentLines([{ sentToKot: true }])).toBe(false);
  });
  it("charge-only (unsent fee line) is not sendable", () => {
    expect(hasSendableUnsentLines([{ sentToKot: true }, { sentToKot: false, isFeeLine: true }])).toBe(false);
  });
  it("unsent product / combo parent alongside a fee line is sendable", () => {
    expect(hasSendableUnsentLines([{ sentToKot: false }, { sentToKot: false, isFeeLine: true }])).toBe(true);
  });
});

describe("store carts", () => {
  const prod = (id: number, direct = false) =>
    ({ id, product_name: `P${id}`, price: 10, tax_pct: 0, ...(direct ? { requires_kitchen: false } : {}) });

  it("sent order + new manual charge -> button stays off; charge kept for the bill", () => {
    const s = usePosOrderStore.getState(); s.resetOrder();
    s.addItem(prod(1));
    s.markCartSentToKot(1, "K1", [{ id: 5, product_id: 1, qty: 1, rate: 10 }] as any);
    s.addManualCharge("Service", 20);
    const cart = usePosOrderStore.getState().cart;
    expect(hasSendableUnsentLines(cart)).toBe(false);
    expect(cart.some((l) => l.isFeeLine && l.rate === 20)).toBe(true);
  });
  it("legit second round (after charge) is sendable again", () => {
    const s = usePosOrderStore.getState(); s.resetOrder();
    s.addItem(prod(1));
    s.markCartSentToKot(1, "K1", [{ id: 5, product_id: 1, qty: 1, rate: 10 }] as any);
    s.addManualCharge("Service", 20);
    s.addItem(prod(2));
    expect(hasSendableUnsentLines(usePosOrderStore.getState().cart)).toBe(true);
  });
  it("direct-service-only unsent cart is sendable", () => {
    const s = usePosOrderStore.getState(); s.resetOrder();
    s.addItem(prod(3, true));
    expect(hasSendableUnsentLines(usePosOrderStore.getState().cart)).toBe(true);
  });
});

describe("countUnsentKitchenLines (PENDING counter)", () => {
  it("counts only unsent non-fee lines", () => {
    expect(countUnsentKitchenLines([])).toBe(0);
    expect(countUnsentKitchenLines([{ sentToKot: false }, { sentToKot: true }])).toBe(1);
  });
  it("charges never increase the pending count", () => {
    expect(countUnsentKitchenLines([{ sentToKot: false, isFeeLine: true }])).toBe(0);
    expect(countUnsentKitchenLines([{ sentToKot: false }, { sentToKot: false, isFeeLine: true }])).toBe(1);
  });
  it("kitchen and direct-service lines both count; store cart with a charge", () => {
    const s = usePosOrderStore.getState(); s.resetOrder();
    s.addItem({ id: 1, product_name: "Pizza", price: 10, tax_pct: 0 } as any);
    s.addItem({ id: 2, product_name: "Coke", price: 5, tax_pct: 0, requires_kitchen: false } as any);
    s.addManualCharge("Service", 20);
    const cart = usePosOrderStore.getState().cart;
    expect(countUnsentKitchenLines(cart)).toBe(2);
    expect(cart.filter((l) => !l.sentToKot).length).toBe(3); // old counter bug
  });
});
