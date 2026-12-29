// UOM v3 S7: customer / default price list for the lines of the active retail POS sale (base unit, tax-exclusive).
// Batch lines keep batch pricing, combo lines the combo price, and a price typed by the cashier is kept. A list whose
// prices include tax does not apply (no conversion). Offers run on top of the resulting price.
import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { getInventoryFeatures, resolvePrice } from "../../services/inventory/uomV3Service";
import { resolveBatchPrice } from "../../utils/batchPricing";
import { listPriceFrom } from "../Billing/usePriceListResolver";
import { withOfflineCopy } from "../../offline/offlineCopy";
import { isNetworkFailure } from "../../offline/offlineBilling";
import { packListPrice, readPosPack } from "../../offline/posPack";
import { outOfReach } from "../../offline/serverReach";

type CartLine = Record<string, unknown>;
type Party = { id?: number | string | null } | null | undefined;

/** How long the POS waits for the server's answer about one item of the sale. The sale cannot be paid meanwhile, so
 *  the wait has an end: an item is then reported as not added, a list price as not found. */
export const ANSWER_LIMIT_MS = 10_000;

/** A line whose price the POS set and may set again. */
const isAutoPriced = (item: CartLine) => Number(item.id) > 0 && !item.batch_id && !item.bundle_id
  && item.price_source !== "manual";

const customerIdOf = (customer: Party) => Number(customer?.id) > 0 ? Number(customer?.id) : undefined;

export function usePosListPrices(cartRef: RefObject<CartLine[]>, setCart: (next: never[]) => void) {
  const [enabled, setEnabled] = useState(false);
  // List prices asked for and not answered yet: the total on screen can still change.
  const [pricesComing, setPricesComing] = useState(0);
  useEffect(() => {
    let alive = true;
    withOfflineCopy("inventory-features", () => getInventoryFeatures())
      .then((res) => {
        const rows: { feature: string; effective?: boolean }[] = res.data?.data || [];
        if (alive) setEnabled(Boolean(rows.find((f) => f.feature === "PRICE_LISTS")?.effective));
      })
      .catch(() => { if (alive) setEnabled(false); });
    return () => { alive = false; };
  }, []);

  // Whose prices the cart is being given. Raising `run` drops answers asked for an earlier customer, or for a cart
  // that has since been replaced.
  const current = useRef<{ run: number; customerId?: number; readOnly: boolean }>({ run: 0, readOnly: false });

  const replace = useCallback((next: CartLine[]) => {
    cartRef.current = next;
    setCart(next as never[]);
  }, [cartRef, setCart]);

  /** Gives every automatically priced line of this product the list price that applies now, if any. */
  const priceProduct = useCallback((productId: number) => {
    if (!enabled || !productId || current.current.readOnly) return;
    const { run, customerId } = current.current;
    setPricesComing((count) => count + 1);
    resolvePrice({ product_id: productId, tax_mode: "exclusive", customer_id: customerId, convert_tax: true }, ANSWER_LIMIT_MS)
      .then((res) => res.data?.data)
      // The server cannot be reached: the same answer from the POS pack kept while online (offline/posPack.ts).
      .catch(async (error) => {
        if (!isNetworkFailure(error) || !(await outOfReach())) throw error;
        return packListPrice(await readPosPack(), productId, customerId);
      })
      .then((answer) => {
        const found = run === current.current.run ? listPriceFrom(answer, "exclusive") : null;
        const fits = (item: CartLine) => Number(item.id) === productId && isAutoPriced(item);
        if (!found || !cartRef.current.some(fits)) return;
        replace(cartRef.current.map((item) => fits(item)
          ? { ...item, price: found.price, rate: found.price, price_source: "price_list" } : item));
      })
      .catch(() => { /* no list price: the line keeps its normal price */ })
      .finally(() => setPricesComing((count) => count - 1));
  }, [enabled, cartRef, replace]);

  const priceAll = useCallback(() => {
    new Set(cartRef.current.filter(isAutoPriced).map((item) => Number(item.id))).forEach(priceProduct);
  }, [cartRef, priceProduct]);

  // Items added before the price-list setting had loaded.
  useEffect(() => { if (enabled) priceAll(); }, [enabled, priceAll]);

  /** The cashier chose another customer for this sale: every line first returns to its normal price, so nothing of
   *  the previous customer stays, then takes the list price that applies now. */
  const changeCustomer = useCallback((customer: Party) => {
    if (current.current.readOnly) return;
    current.current = { run: current.current.run + 1, customerId: customerIdOf(customer), readOnly: false };
    if (cartRef.current.some((item) => item.price_source === "price_list" && isAutoPriced(item))) {
      replace(cartRef.current.map((item) => {
        if (item.price_source !== "price_list" || !isAutoPriced(item)) return item;
        const { price, rate } = resolveBatchPrice(null, item, "exclusive");
        return { ...item, price, rate, price_source: undefined };
      }));
    }
    priceAll();
  }, [cartRef, replace, priceAll]);

  /** The sale on screen was replaced together with its customer (held sale recalled, saved invoice opened): its
   *  prices are already that customer's and stay. `readOnly`: a saved invoice, whose prices are never changed. */
  const trackSale = useCallback((customer: Party, readOnly = false) => {
    current.current = { run: current.current.run + 1, customerId: customerIdOf(customer), readOnly };
  }, []);

  return { priceProduct, priceAll, changeCustomer, trackSale, pricesComing };
}
