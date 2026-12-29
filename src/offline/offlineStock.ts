// Stock the POS shows next to an item. Bills saved offline and not yet sent are not in the server's figures (nor in
// the copy kept for offline work), so their quantities are taken off here. Every retail POS line is in the product's
// base unit, so a line's qty is the stock it uses.
import { getOfflineDb } from "./offlineDb";
import { getTenantId } from "./offlineBilling";

type QueuedLine = { product_id?: number | string | null; qty?: number | string | null; batch_id?: number | string | null };

/** Base-unit quantity per product (and per batch) in offline bills still waiting to be sent. */
export async function pendingOfflineQuantities(): Promise<{ products: Map<number, number>; batches: Map<number, number> }> {
  const products = new Map<number, number>();
  const batches = new Map<number, number>();
  const tenant = getTenantId();
  if (!tenant) return { products, batches };
  try {
    const bills = await getOfflineDb(tenant).outbox_bills.where("status").equals("pending").toArray();
    for (const bill of bills) {
      // A bill's items are the lines its receipt printed, free offer items included (offlineSaleLines.ts).
      const payload = bill.payload as { items?: QueuedLine[] } | null;
      for (const line of payload?.items ?? []) {
        const productId = Number(line.product_id);
        const qty = Number(line.qty) || 0;
        if (!(productId > 0) || qty <= 0) continue;
        products.set(productId, (products.get(productId) ?? 0) + qty);
        const batchId = Number(line.batch_id);
        if (batchId > 0) batches.set(batchId, (batches.get(batchId) ?? 0) + qty);
      }
    }
  } catch {
    /* no offline database: nothing waiting */
  }
  return { products, batches };
}

type QueuedOfferLine = QueuedLine & { promotion_snapshot?: { promotions?: { campaign_id?: unknown; promotion_type?: unknown }[] } | null };

/** Quantity of each product offer bills saved offline and not yet sent gave a customer, by
 *  `${campaign}:${product}:${customer}`: a capped offer has that much less left (offline/localOffers.ts). */
export async function pendingOfferUsage(): Promise<Map<string, number>> {
  const used = new Map<string, number>();
  const tenant = getTenantId();
  if (!tenant) return used;
  try {
    const bills = await getOfflineDb(tenant).outbox_bills.where("status").equals("pending").toArray();
    for (const bill of bills) {
      const payload = bill.payload as { customer_id?: unknown; items?: QueuedOfferLine[] } | null;
      const customerId = Number(payload?.customer_id);
      if (!(customerId > 0)) continue;
      for (const line of payload?.items ?? []) {
        const qty = Number(line.qty) || 0;
        for (const entry of line.promotion_snapshot?.promotions ?? []) {
          if (entry.promotion_type !== "PRICE_DISCOUNT" || qty <= 0) continue;
          const key = `${Number(entry.campaign_id)}:${Number(line.product_id)}:${customerId}`;
          used.set(key, (used.get(key) ?? 0) + qty);
        }
      }
    }
  } catch {
    /* no offline database: nothing waiting */
  }
  return used;
}

/** stock per product, less what offline bills waiting to be sent have taken. */
export function lessPending(stock: Map<number, number>, pending: Map<number, number>): Map<number, number> {
  if (!pending.size) return stock;
  const next = new Map(stock);
  pending.forEach((qty, productId) => {
    if (next.has(productId)) next.set(productId, Number(((next.get(productId) ?? 0) - qty).toFixed(6)));
  });
  return next;
}
