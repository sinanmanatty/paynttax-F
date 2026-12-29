import { addQuantity, changeComboQuantity } from "../../../services/inventory/bundleCart";
import { resolveBatchPrice } from "../../../utils/batchPricing";
import { isKnownOutOfStock } from "../posCheckoutGuards";
import { isRawMaterial } from "./posHelpers";

// Cart line identity: product_id alone is NOT unique once batches exist (one
// line per batch). Every operation on "this one line" must match on line_key.
// line_key is only correct while (product_id, batch_id) never change after a
// line is created; if a line's batch or product is ever reassigned in place,
// regenerate line_key at that point.
export const makeLineKey = (productId: any, batchId?: number | null) =>
  `${productId}::${batchId || "none"}`;

// Services and Non-Inventory items never carry stock (same rule as
// is_inventory_tracked backend-side): prefer the backend flag, else fall back
// to the case-normalized item type / non-inventory flag.
export const isStockTracked = (product: any) =>
  product.is_inventory_tracked ??
  (!product.is_non_inventory &&
    String(product.item_type || "product").toLowerCase() !== "service");

// A serial/IMEI-tracked product has no batch concept and must go through the
// InventoryUnit picker instead of the batch/qty-increment path.
export const isUnitTracked = (product: any) => {
  const mode = String(product.tracking_mode || "quantity").toLowerCase();
  return mode === "serial" || mode === "imei";
};

// Why a product cannot be sold right now (toast text), or null if it can.
export const getUnsellableReason = (product: any): string | null => {
  // Defensive second gate -- the grid already excludes Raw Materials, but this
  // catches anything that reaches addToCart some other way (held invoice
  // replay, stale cart data, future call site).
  if (isRawMaterial(product)) {
    return `${product.name || "Item"} is a Raw Material and cannot be sold directly`;
  }
  if (!(Number(product.price) > 0)) {
    return `${product.name || "Item"} has no selling price set`;
  }
  if (isStockTracked(product) && isKnownOutOfStock(product.stock)) {
    return `${product.name || "Item"} is out of stock`;
  }
  return null;
};

type BatchRates = {
  tax_excl_rate?: number | null;
  tax_incl_rate?: number | null;
  msp?: number | null;
  [key: string]: any;
} | null;

/**
 * Adds `product` (already batch-resolved) to `cart`: bumps qty when the same
 * (product, batch) line exists, else appends a fresh line. Returns the new
 * cart, the line key and whether the line is new (a new batch-less line also
 * needs its list price applied by the caller).
 */
export function addProductLine(
  cart: any[],
  product: any,
  batchId?: number,
  batchNo?: string,
  expiryDate?: string | null,
  batchCost?: number | null,
  batchRates?: BatchRates,
) {
  const pricing = resolveBatchPrice(batchRates, product, "exclusive");
  const lineKey = makeLineKey(product.id, batchId);
  const exist = cart.find((item) => item.line_key === lineKey);

  if (exist) {
    return {
      cart: cart.map((item) =>
        item.line_key === lineKey ? { ...item, qty: item.qty + 1 } : item,
      ),
      lineKey,
      isNew: false,
      price: pricing.price,
    };
  }

  return {
    cart: [
      ...cart,
      {
        ...product,
        qty: 1,
        price: pricing.price,
        rate: pricing.rate,
        batch_id: batchId,
        batch_no: batchNo,
        // Tax-on-Margin preview only: lot cost wins over product cost, same
        // priority as the backend (marginTaxService.py).
        batch_cost: Number(batchCost) || 0,
        batch_tax_excl_rate: batchRates?.tax_excl_rate,
        batch_tax_incl_rate: batchRates?.tax_incl_rate,
        batch_msp: pricing.effectiveMsp,
        expiry_date: expiryDate ?? null,
        line_key: lineKey,
        // Price before any list price: a customer change starts again from it.
        list_base_price: pricing.price,
        list_base_rate: pricing.rate,
      },
    ],
    lineKey,
    isNew: true,
    price: pricing.price,
  };
}

/** A cart line with what the edit window gave back, made safe. */
export function editedCartLine(item: any, updatedItem: any) {
  const price = Math.max(Number(updatedItem.price || updatedItem.rate || 0) || 0, 0);
  const merged = {
    ...item,
    ...updatedItem,
    price_source: price === Number(item.price || item.rate || 0) ? item.price_source : "manual",
    price,
    rate: price,
    qty: Math.max(Number(updatedItem.qty || 0) || 0, 0),
    discount_pct: Math.min(Math.max(Number(updatedItem.discount_pct || 0) || 0, 0), 100),
    unit: updatedItem.unit || item.unit || "Nos",
    specification: updatedItem.specification || "",
  };
  // Defensive regen, not currently reachable: CartItemEditModal has
  // no batch/product selector today, so product_id/batch_id never
  // actually change here. If a future edit flow adds one, this keeps
  // line_key correct instead of silently going stale (see the RULE
  // comment on makeLineKey above). Otherwise the line keeps its key: a
  // combo's line has its own, and under the product's key the next tap on
  // that product would raise the combo's quantity.
  const key = makeLineKey(merged.id ?? merged.product_id, merged.batch_id);
  if (key !== makeLineKey(item.id ?? item.product_id, item.batch_id)) merged.line_key = key;
  return merged;
}

/**
 * A combo part as an ordinary line of its product, at the normal price it was added with. `keepTyped`: the combo's
 * price was already off, so a price or discount typed since then is what the cashier sees, and it stays.
 */
function ordinaryLine(part: any, qty: number, keepTyped: boolean) {
  const line = { ...part, qty,
    bundle_id: undefined, bundle_instance_id: undefined, bundle_name: undefined, bundle_price: undefined };
  if (keepTyped && part.price_source === "manual") return line;
  // A sale held before the normal price was kept on the line: the product's own price.
  const normal = Number(part.list_base_price) > 0
    ? { price: part.list_base_price, rate: part.list_base_rate }
    : resolveBatchPrice(null, part, "exclusive");
  return { ...line, price: normal.price, rate: normal.rate, price_source: undefined,
    discount_pct: keepTyped ? part.discount_pct : 0 };
}

const changedByCashier = (line: any) =>
  line.price_source === "manual" || Number(line.discount_pct) > 0 || Boolean(line.specification);

/**
 * The cart after a combo's line got quantity `qty` (0 = removed); the rules are in changeComboQuantity. What leaves
 * the combo becomes the cart's line of that product and batch, or joins the one already there. A line the cashier
 * changed (price, discount, note) and a part left of an ended combo stay two lines: joined, one would take over
 * the other's price.
 */
export function setComboLineQty(cart: any[], lineKey: string, qty: number, priceRemoved: boolean): any[] {
  const index = cart.findIndex((line) => line.line_key === lineKey);
  if (index < 0) return cart;
  const next = changeComboQuantity(cart, index, Number(cart[index].qty) || 0, qty, priceRemoved,
    (part, left) => ordinaryLine(part, left, priceRemoved)).filter((line) => line.qty > 0);
  const comboStays = next.some((line) => line.line_key === lineKey && line.bundle_id);
  return next.filter((line) => !line.bundle_id && !cart.includes(line)).reduce((lines: any[], line) => {
    const key = makeLineKey(line.id, line.batch_id);
    const own = lines.find((other) => other.line_key === key);
    if (!own) return lines.map((other) => (other === line ? { ...line, line_key: key } : other));
    if (!comboStays && (changedByCashier(own) || changedByCashier(line))) return lines;
    return lines.filter((other) => other !== line)
      .map((other) => (other === own ? { ...own, qty: addQuantity(own.qty, line.qty) } : other));
  }, next);
}

export type QtyChange =
  | { kind: "cart"; cart: any[] }
  | { kind: "combo"; item: any; qty: number }
  | { kind: "reopen-picker"; item: any };

/**
 * Plus / minus / remove on one cart line. A serial/IMEI line's qty is always
 * its selected-unit count, so "inc" reopens the unit picker and "dec" drops
 * the last unit (or the line when none would be left). A combo's line gives
 * the quantity asked for; setComboLineQty turns it into a cart.
 */
export function changeLineQty(cart: any[], lineKey: string, type: string): QtyChange {
  const item = cart.find((i) => i.line_key === lineKey);

  if (item?.bundle_id) {
    // One more unit of a serial/IMEI part is picked for an ordinary line of the product.
    if (type === "inc" && isUnitTracked(item)) return { kind: "reopen-picker", item: ordinaryLine(item, 1, false) };
    return { kind: "combo", item, qty: type === "remove" ? 0 : addQuantity(item.qty, type === "inc" ? 1 : -1) };
  }

  if (item && isUnitTracked(item) && type !== "remove") {
    if (type === "inc") return { kind: "reopen-picker", item };
    const currentIds: number[] = Array.isArray(item.unit_ids) ? item.unit_ids : [];
    if (currentIds.length <= 1) {
      return { kind: "cart", cart: cart.filter((i) => i.line_key !== lineKey) };
    }
    const nextIds = currentIds.slice(0, -1);
    return {
      kind: "cart",
      cart: cart.map((i) =>
        i.line_key === lineKey ? { ...i, qty: nextIds.length, unit_ids: nextIds } : i,
      ),
    };
  }

  return {
    kind: "cart",
    cart: cart
      .map((i) =>
        i.line_key === lineKey
          ? {
              ...i,
              qty: type === "remove" ? 0 : type === "inc" ? i.qty + 1 : i.qty - 1,
            }
          : i,
      )
      .filter((i) => i.qty > 0),
  };
}
