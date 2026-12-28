// Add-ons under their dish, for the POS cart and the waiter cart alike.
//
// An add-on is a cart line of its own (own price and tax) that names its dish in `parent_key`. Its quantity always
// follows the dish: `per_dish` of it on every plate, so two burgers with cheese are two cheese, never one and a half.

export type AddonFields = { parent_key?: string; per_dish?: number };
type Line = AddonFields & { qty: number };
/** Reads the line's own key: the POS cart calls it line_key, the waiter cart key. */
export type KeyOf<L> = (line: L) => string;

export const addonsOf = <L extends Line>(cart: L[], key: string): L[] => cart.filter((l) => l.parent_key === key);

/** The line and, when it is a dish, its add-ons. */
export const withoutLine = <L extends Line>(cart: L[], keyOf: KeyOf<L>, key: string): L[] =>
  cart.filter((l) => keyOf(l) !== key && l.parent_key !== key);

/** Sets the quantity of a dish and of its add-ons with it. Zero or less removes all of them. */
export function setDishQty<L extends Line>(cart: L[], keyOf: KeyOf<L>, key: string, qty: number): L[] {
  if (qty <= 0) return withoutLine(cart, keyOf, key);
  return cart.map((l) => (keyOf(l) === key ? { ...l, qty } : l.parent_key === key ? { ...l, qty: qty * (l.per_dish ?? 1) } : l));
}

/** +/- on a line. On an add-on it changes how many go on each plate; none left removes it. */
export function changeQty<L extends Line>(cart: L[], keyOf: KeyOf<L>, key: string, delta: number): L[] {
  const line = cart.find((l) => keyOf(l) === key);
  if (!line) return cart;
  const dish = line.parent_key ? cart.find((l) => keyOf(l) === line.parent_key) : undefined;
  if (!dish) return setDishQty(cart, keyOf, key, line.qty + delta);
  const per = (line.per_dish ?? 1) + delta;
  return per <= 0
    ? withoutLine(cart, keyOf, key)
    : cart.map((l) => (keyOf(l) === key ? { ...l, per_dish: per, qty: per * dish.qty } : l));
}

/**
 * Puts add-ons on a dish. One that is on it already counts up instead of standing there twice. `make` builds the cart
 * line of an add-on product for that dish.
 */
export function attachAddons<L extends Line, P>(
  cart: L[], keyOf: KeyOf<L>, key: string, addons: P[], same: (line: L, addon: P) => boolean, make: (addon: P) => L,
): L[] {
  let next = cart;
  for (const addon of addons) {
    const dish = next.find((l) => keyOf(l) === key);
    if (!dish) return next;
    const there = next.find((l) => l.parent_key === key && same(l, addon));
    if (there) {
      next = changeQty(next, keyOf, keyOf(there), 1);
      continue;
    }
    const at = Math.max(...next.map((l, i) => (keyOf(l) === key || l.parent_key === key ? i : -1))) + 1;
    next = [...next.slice(0, at), { ...make(addon), parent_key: key, per_dish: 1, qty: dish.qty }, ...next.slice(at)];
  }
  return next;
}

/** Takes one plate off a line of several, so add-ons can go on that one only. Returns the cart and the plate's key. */
export function splitOne<L extends Line>(cart: L[], keyOf: KeyOf<L>, key: string, copy: (line: L) => L): { cart: L[]; key: string } {
  const at = cart.findIndex((l) => keyOf(l) === key);
  if (at < 0 || cart[at].qty <= 1) return { cart, key };
  const plate = { ...copy(cart[at]), qty: 1 };
  const own = addonsOf(cart, key).map((l) => ({ ...copy(l), parent_key: keyOf(plate), qty: l.per_dish ?? 1 }));
  const rest = setDishQty(cart, keyOf, key, cart[at].qty - 1);
  const end = Math.max(...rest.map((l, i) => (keyOf(l) === key || l.parent_key === key ? i : -1))) + 1;
  return { cart: [...rest.slice(0, end), plate, ...own, ...rest.slice(end)], key: keyOf(plate) };
}

/** Every line once, each add-on right under its dish. An add-on whose dish is gone (billed, voided) stands alone. */
export function nestLines<L>(lines: L[], idOf: (l: L) => unknown, parentOf: (l: L) => unknown): { line: L; isAddon: boolean }[] {
  const ids = new Set(lines.map(idOf));
  const under = (l: L) => {
    const parent = parentOf(l);
    return parent != null && ids.has(parent) && parent !== idOf(l);
  };
  return lines.filter((l) => !under(l)).flatMap((dish) => [
    { line: dish, isAddon: false },
    ...lines.filter((l) => under(l) && parentOf(l) === idOf(dish)).map((line) => ({ line, isAddon: true })),
  ]);
}

export const nestCart = <L extends Line>(cart: L[], keyOf: KeyOf<L>) => nestLines(cart, keyOf, (l) => l.parent_key);
/** KOT lines as the server sends them. */
export const nestKotItems = <I extends { id: number; parent_line_id?: number | null }>(items: I[]) =>
  nestLines(items, (i) => i.id, (i) => i.parent_line_id);

/** What a KOT request needs to link them: dishes carry their key, add-ons their dish's. */
export function kotLineKeys<L extends Line & { product_id?: number | null }>(line: L, keyOf: KeyOf<L>, cart: L[]) {
  const parent = line.parent_key && cart.some((l) => keyOf(l) === line.parent_key) ? line.parent_key : undefined;
  return parent ? { parent_line_key: parent } : line.product_id != null ? { line_key: keyOf(line) } : {};
}
