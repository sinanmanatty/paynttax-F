// Paid add-ons of a dish (Burger -> Extra Cheese). Each chosen add-on is rung in as its own cart line of a
// normal catalog product, so price, tax, stock and kitchen routing follow the existing paths; the server
// re-prices every catalog line, so the prices here are only what the cashier sees.

export type AddonOffer = {
  product_id: number;
  name: string;
  selling_price_exc_tax?: number;
  selling_price_inc_tax?: number;
};

/** Cart-ready product for one offered add-on: the catalog entry when the screen has it (branch price, tax),
 *  else the offer itself. */
export function addonCartProduct(offer: AddonOffer, catalog: any[]): any {
  const found = catalog.find((p) => Number(p?.id) === Number(offer.product_id));
  if (found) return found;
  return {
    id: offer.product_id,
    name: offer.name,
    price: Number(offer.selling_price_exc_tax ?? offer.selling_price_inc_tax ?? 0) || 0,
    unit: "Nos",
    tax_pct: 0,
    requires_kitchen: true,
  };
}

/** Add-ons a dish offers, minus any that are not sellable on this screen right now. */
export function offeredAddons(product: any, catalog: any[]): AddonOffer[] {
  const list: AddonOffer[] = Array.isArray(product?.addons) ? product.addons : [];
  return list.filter((a) => {
    const found = catalog.find((p) => Number(p?.id) === Number(a.product_id));
    return !(found && found.is_available === false);
  });
}

/** Sum of the chosen add-ons' displayed prices. */
export function addonsTotal(chosen: AddonOffer[], catalog: any[]): number {
  return chosen.reduce((s, a) => s + (Number(addonCartProduct(a, catalog).price) || 0), 0);
}
