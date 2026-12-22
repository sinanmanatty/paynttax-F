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
