import { describe, expect, it } from "vitest";
import { addToCart, changeLineQty, productQty, setLineNote, type CartLine } from "./waiterCart";

const burger = { id: 1, name: "Burger", price: 100, tax_pct: 5 };
const lines = (cart: CartLine[]) => cart.map((l) => [l.qty, l.specification]);

describe("waiter cart", () => {
  it("keeps every note when the same dish is added with another one", () => {
    let cart = addToCart([], burger, "no nuts");
    cart = addToCart(cart, burger, "extra spicy");
    cart = addToCart(cart, burger);
    expect(lines(cart)).toEqual([[1, "no nuts"], [1, "extra spicy"], [1, ""]]);
    expect(new Set(cart.map((l) => l.key)).size).toBe(3);
    expect(productQty(cart, 1)).toBe(3);
  });

  it("counts up the line with the same note", () => {
    let cart = addToCart(addToCart([], burger), burger);
    cart = addToCart(addToCart(cart, burger, "No onions"), burger, " no onions ");
    expect(lines(cart)).toEqual([[2, ""], [2, "No onions"]]);
  });

  it("changes the quantity and note of one line only", () => {
    let cart = addToCart(addToCart([], burger, "no nuts"), burger);
    cart = changeLineQty(cart, cart[1].key, 1);
    expect(lines(cart)).toEqual([[1, "no nuts"], [2, ""]]);
    cart = setLineNote(cart, cart[1].key, " well done ");
    expect(lines(cart)).toEqual([[1, "no nuts"], [2, "well done"]]);
    expect(lines(changeLineQty(cart, cart[0].key, -1))).toEqual([[2, "well done"]]);
  });
});
