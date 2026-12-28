// Paid add-ons of a dish (Burger -> Extra Cheese). Each chosen add-on is rung in as its own cart line of a
// normal catalog product, so price, tax, stock and kitchen routing follow the existing paths; the server
// re-prices every catalog line, so the prices here are only what the cashier sees.

export type AddonOffer = {
  product_id: number;
  name: string;
  selling_price_exc_tax?: number;
  selling_price_inc_tax?: number;
  /** At least one of the required add-ons of a dish must be chosen. */
  is_required?: boolean;
  /** Ask as soon as the dish is tapped; the guest may take none. */
  auto_prompt?: boolean;
};

/** Tapping this dish opens the add-on picker before it goes into the cart. */
export const asksForAddons = (offers: AddonOffer[]): boolean => offers.some((o) => o.is_required || o.auto_prompt);

/** False while a required choice is still missing. */
export function requiredChosen(offers: AddonOffer[], chosen: AddonOffer[]): boolean {
  return !offers.some((o) => o.is_required) || chosen.some((o) => o.is_required);
}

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
    return !(found && (found.is_available === false || found.is_sold_out));
  });
}

/** Tax-inclusive display price for a product or offer, matching cart and Menu Manager totals. */
export function displayIncTaxPrice(product: any): number {
  const base = Number(product?.price ?? product?.selling_price_exc_tax ?? 0) || 0;
  const taxPct = Number(product?.tax_pct ?? product?.sale_tax_percent ?? product?.tax_rate ?? 0) || 0;
  if (base > 0) return base * (1 + taxPct / 100);
  return Number(product?.selling_price_inc_tax ?? 0) || 0;
}

/** Tax-inclusive display price for one offered add-on. */
export function addonDisplayPrice(offer: AddonOffer, catalog: any[]): number {
  const found = catalog.find((p) => Number(p?.id) === Number(offer.product_id));
  if (found) return displayIncTaxPrice(found);
  if (offer.selling_price_inc_tax != null) return Number(offer.selling_price_inc_tax) || 0;
  return Number(offer.selling_price_exc_tax ?? 0) || 0;
}

/** Sum of the chosen add-ons' displayed (tax-inclusive) prices. */
export function addonsTotal(chosen: AddonOffer[], catalog: any[]): number {
  return chosen.reduce((s, a) => s + addonDisplayPrice(a, catalog), 0);
}
