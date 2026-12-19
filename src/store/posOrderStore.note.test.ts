import { describe, expect, it } from "vitest";
import { usePosOrderStore } from "./posOrderStore";
import { buildKotItems } from "../pages/billing/restaurantOrderMeta";

describe("line note", () => {
  it("setLineNote stores a trimmed note, empty clears it, and it goes into the KOT item", () => {
    const s = usePosOrderStore.getState();
    s.clearCart?.();
    usePosOrderStore.setState({ cart: [{ line_key: "k", product_id: 1, product_name: "Coke", qty: 1, unit: "Nos", rate: 40, tax_pct: 0, discount_pct: 0, sentToKot: false }] });
    usePosOrderStore.getState().setLineNote("k", "  Cold ");
    expect(usePosOrderStore.getState().cart[0].specification).toBe("Cold");
    expect(buildKotItems(usePosOrderStore.getState().cart)[0].specification).toBe("Cold");
    usePosOrderStore.getState().setLineNote("k", " ");
    expect(usePosOrderStore.getState().cart[0].specification).toBeUndefined();
  });

  it("addItem increments qty on existing unsent line instead of duplicating", () => {
    usePosOrderStore.getState().resetOrder();
    const burger = { id: 10, name: "Burger", product_code: "BGR", price: 250, tax_pct: 5 };
    usePosOrderStore.getState().addItem(burger);
    usePosOrderStore.getState().addItem(burger);
    const cart = usePosOrderStore.getState().cart;
    expect(cart).toHaveLength(1);
    expect(cart[0].qty).toBe(2);
  });
});
