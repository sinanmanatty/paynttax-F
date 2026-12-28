// Cart lines of the waiter order screen. A line is one dish with one kitchen note: the same dish with another note
// ("no nuts") is a line of its own, so adding a dish never changes or spreads the note of one already in the cart.

import { addonsOf, attachAddons, changeQty, splitOne, withoutLine } from "../../utils/cartAddons";

export type CartLine = {
  key: string;
  product_id: number;
  product_name: string;
  product_code: string;
  qty: number;
  unit: string;
  rate: number;
  tax_pct: number;
  specification: string;
  /** Add-on of another line, and how many go on each plate (utils/cartAddons.ts). */
  parent_key?: string;
  per_dish?: number;
};

export const cartKey = (line: CartLine) => line.key;
let lineNo = 0;
const newKey = (id: number) => `${id}-${Date.now().toString(36)}-${(lineNo += 1)}`;

const newLine = (product: any, note = ""): CartLine => ({
  key: newKey(product.id),
  product_id: product.id,
  product_name: product.name || product.product_name || "Item",
  product_code: product.code || product.product_code || "",
  qty: 1,
  unit: product.unit || "Nos",
  rate: Number(product.price) || 0,
  tax_pct: Number(product.tax_pct) || 0,
  specification: note.trim(),
});

const sameNote = (a?: string, b?: string) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

/** One more of this dish with this note (none when empty). */
export function addToCart(cart: CartLine[], product: any, note = ""): CartLine[] {
  const existing = cart.find((l) => l.product_id === product.id && !l.parent_key && sameNote(l.specification, note)
    && addonsOf(cart, l.key).length === 0);
  if (existing) return changeLineQty(cart, existing.key, 1);
  return [...cart, newLine(product, note)];
}

const isAddonLine = (line: CartLine, addon: any) => line.product_id === addon.id;

/** A new line of the dish with these add-ons under it. */
export function addDishWithAddons(cart: CartLine[], product: any, addons: any[], note = ""): CartLine[] {
  const dish = newLine(product, note);
  return attachAddons([...cart, dish], cartKey, dish.key, addons, isAddonLine, (a) => newLine(a));
}

/** Add-ons for a line in the cart: on every plate of it, or on one plate only. */
export function addAddons(cart: CartLine[], key: string, addons: any[], onOnePlate: boolean): CartLine[] {
  const target = onOnePlate ? splitOne(cart, cartKey, key, (l) => ({ ...l, key: newKey(l.product_id) })) : { cart, key };
  return attachAddons(target.cart, cartKey, target.key, addons, isAddonLine, (a) => newLine(a));
}

/** Changes one line, and the add-ons of a dish with it; a line that reaches zero is removed. */
export const changeLineQty = (cart: CartLine[], key: string, delta: number): CartLine[] => changeQty(cart, cartKey, key, delta);

/** A dish goes with its add-ons. */
export const removeCartLine = (cart: CartLine[], key: string): CartLine[] => withoutLine(cart, cartKey, key);

export const setLineNote = (cart: CartLine[], key: string, note: string): CartLine[] =>
  cart.map((l) => (l.key === key ? { ...l, specification: note.trim() } : l));

export const productQty = (cart: CartLine[], productId: number): number =>
  cart.reduce((sum, l) => sum + (l.product_id === productId ? l.qty : 0), 0);
