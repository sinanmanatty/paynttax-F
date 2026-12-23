// Cart lines of the waiter order screen. A line is one dish with one kitchen note: the same dish with another note
// ("no nuts") is a line of its own, so adding a dish never changes or spreads the note of one already in the cart.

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
};

const sameNote = (a?: string, b?: string) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

/** One more of this dish with this note (none when empty). */
export function addToCart(cart: CartLine[], product: any, note = ""): CartLine[] {
  const existing = cart.find((l) => l.product_id === product.id && sameNote(l.specification, note));
  if (existing) return changeLineQty(cart, existing.key, 1);
  return [
    ...cart,
    {
      key: `${product.id}-${Date.now()}-${cart.length}`,
      product_id: product.id,
      product_name: product.name || product.product_name || "Item",
      product_code: product.code || product.product_code || "",
      qty: 1,
      unit: product.unit || "Nos",
      rate: Number(product.price) || 0,
      tax_pct: Number(product.tax_pct) || 0,
      specification: note.trim(),
    },
  ];
}

/** Changes one line only; a line that reaches zero is removed. */
export const changeLineQty = (cart: CartLine[], key: string, delta: number): CartLine[] =>
  cart.map((l) => (l.key === key ? { ...l, qty: l.qty + delta } : l)).filter((l) => l.qty > 0);

export const setLineNote = (cart: CartLine[], key: string, note: string): CartLine[] =>
  cart.map((l) => (l.key === key ? { ...l, specification: note.trim() } : l));

export const productQty = (cart: CartLine[], productId: number): number =>
  cart.reduce((sum, l) => sum + (l.product_id === productId ? l.qty : 0), 0);
