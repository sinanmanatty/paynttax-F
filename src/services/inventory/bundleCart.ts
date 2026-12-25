import type { BundleScanResponse } from "./bundleService";

// Preview only. The existing backend revalidates and reallocates on posting.
export function bundlePriceScale(price: number, standaloneTotal: number) {
  return standaloneTotal > 0 ? Math.max(0, price) / standaloneTotal : 1;
}

// One component's allocated rate, rounded to 4 decimals like the server's
// allocation (_round4). A raw float (e.g. 10 * 150/181) is refused by the
// sale API ("Entered rate supports at most 6 decimal places") before the
// server reprices the combo. Used by Sales Invoice and POS.
export function bundleAllocatedRate(standaloneRate: number, scale: number) {
  return Math.round((Number(standaloneRate) || 0) * scale * 10000) / 10000;
}

interface ComboPart { bundle_id?: unknown; bundle_instance_id?: unknown; qty?: unknown }

/** The combo a cart line belongs to, "" for an ordinary line. Lines are grouped as the server groups them. */
export const comboKey = (line: ComboPart) => Number(line.bundle_id) > 0
  ? String(line.bundle_instance_id || `bundle-${line.bundle_id}`) : "";

/** Sum of two quantities without a floating-point tail (0.3 - 0.1 = 0.2). */
export const addQuantity = (a: unknown, b: unknown) => Math.round(((Number(a) || 0) + (Number(b) || 0)) * 1e6) / 1e6;

export const comboEndedMessage = (name?: string) =>
  `${name || "The combo"} is no longer complete, so its items are now at their normal price.`;
export const comboExtraMessage = (name: string, held: number) =>
  `The combo has only ${held} ${name}. The extra is added at its normal price.`;
export const comboShortMessage = (name: string) =>
  `The cart does not have enough items for ${name} as well, so it is not applied.`;

/**
 * The cart after the quantity of one part of a combo changed from `held` to `qty` (0 = removed). The server sells a
 * combo only complete, so:
 *  - more than the combo holds: the combo stays and the extra becomes an ordinary line at the end;
 *  - less: the combo ends and every part left of it becomes an ordinary line.
 * `priceRemoved`: the cashier had already taken the combo's price off. Its parts are sold as ordinary products then,
 * so the combo ends in both cases. `ordinary` turns a part into an ordinary line of its product.
 */
export function changeComboQuantity<T extends ComboPart>(lines: T[], index: number, held: number, qty: number,
  priceRemoved: boolean, ordinary: (part: T, qty: number, extra: boolean) => T): T[] {
  const changed = lines[index];
  if (qty > held && !priceRemoved) {
    return [...lines.map((line, i) => (i === index ? { ...changed, qty: held } : line)),
      ordinary(changed, addQuantity(qty, -held), true)];
  }
  const combo = comboKey(changed);
  return lines.map((line, i) => comboKey(line) !== combo ? line
    : ordinary(line, i === index ? qty : Number(line.qty) || 0, false));
}

export interface BundleProduct {
  id: number;
  name?: string;
  item_type?: string;
  tracking_mode?: string;
  selling_price_exc_tax?: number;
  is_inventory_tracked?: boolean;
  is_non_inventory?: boolean;
}

export interface BundleBatch {
  id: number;
  batch_no: string;
  purchase_cost?: number | null;
}

export async function prepareBundleComponents<T extends BundleProduct>(
  bundle: BundleScanResponse,
  products: T[],
  resolveBatch: (id: number) => Promise<{ action: string; batches: BundleBatch[] }>,
) {
  if (!bundle.items.length) throw new Error(`Combo "${bundle.name}" has no items configured.`);
  const resolved = [];
  for (const item of bundle.items) {
    const product = products.find((p) => Number(p.id) === Number(item.product_id));
    if (!product) throw new Error(`Combo item #${item.product_id} is no longer available.`);
    if ((product.item_type || "").toLowerCase() === "raw_material") {
      throw new Error(`${product.name}: raw materials cannot be sold.`);
    }
    if (["serial", "imei"].includes(product.tracking_mode || "")) {
      throw new Error(`${product.name} requires unit selection. The combo was not added.`);
    }
    if (!(item.qty > 0)) throw new Error("Invalid combo component quantity.");
    let batch: BundleBatch | undefined;
    const tracked = product.is_inventory_tracked ??
      (!product.is_non_inventory && (product.item_type || "product") !== "service");
    if (tracked) {
      const resolution = await resolveBatch(product.id);
      if (resolution.action === "auto" && resolution.batches[0]) batch = resolution.batches[0];
      else if (resolution.action !== "none") {
        throw new Error(`${product.name} needs an available batch or batch selection. The combo was not added.`);
      }
    }
    resolved.push({ product, qty: item.qty, batch });
  }
  const standalone = resolved.reduce((sum, r) => sum + Number(r.product.selling_price_exc_tax || 0) * r.qty, 0);
  if (standalone <= 0) throw new Error("Combo has no allocatable component value.");
  const scale = bundlePriceScale(bundle.price, standalone);
  const instance = `${bundle.id}-${crypto.randomUUID()}`;
  return resolved.map((r) => ({ ...r,
    rate: bundleAllocatedRate(Number(r.product.selling_price_exc_tax || 0), scale),
    bundle_id: bundle.id, bundle_instance_id: instance,
    bundle_name: bundle.name, bundle_price: bundle.price,
  }));
}
