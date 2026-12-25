// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getOfflineDb } from "./offlineDb";
import { pendingOfferUsage, pendingOfflineQuantities } from "./offlineStock";

const offer = (campaign_id: number, promotion_type = "PRICE_DISCOUNT") => ({ campaign_id, promotion_type });
const bill = (key: string, payload: unknown, status: "pending" | "synced" = "pending") => ({
  clientMutationId: key, invoiceNo: `POS1-${key}`, payload, createdAt: "2026-12-25T10:00:00.000Z", status, attempts: 0,
});

beforeEach(() => localStorage.setItem("user", JSON.stringify({ admin_id: 41 })));
afterEach(async () => {
  await getOfflineDb(41).outbox_bills.clear();
  localStorage.clear();
});

describe("offline bills not yet sent", () => {
  it("count what each customer took of each product offer", async () => {
    await getOfflineDb(41).outbox_bills.bulkAdd([
      bill("1", { customer_id: 9, items: [
        { product_id: 2, qty: 2, promotion_snapshot: { promotions: [offer(5)] } },
        { product_id: 2, qty: 3 },
        { product_id: 3, qty: 1, promotion_snapshot: { promotions: [offer(5), offer(6)] } },
      ] }),
      bill("2", { customer_id: 9, items: [{ product_id: 2, qty: 1, promotion_snapshot: { promotions: [offer(5)] } }] }),
      bill("3", { items: [{ product_id: 2, qty: 4, promotion_snapshot: { promotions: [offer(5)] } }] }),
      bill("4", { customer_id: 9, items: [{ product_id: 2, qty: 6, promotion_snapshot: { promotions: [offer(5)] } }] }, "synced"),
      bill("5", { customer_id: 9, items: [{ product_id: 7, qty: 1, promotion_snapshot: { promotions: [offer(8, "BUY_X_GET_Y")] } }] }),
    ]);
    expect(Object.fromEntries(await pendingOfferUsage())).toEqual({ "5:2:9": 3, "5:3:9": 1, "6:3:9": 1 });
  });

  it("take their quantities off the stock shown", async () => {
    await getOfflineDb(41).outbox_bills.add(bill("1", { items: [{ product_id: 2, qty: 2, batch_id: 7 }] }));
    const pending = await pendingOfflineQuantities();
    expect(pending.products.get(2)).toBe(2);
    expect(pending.batches.get(7)).toBe(2);
  });
});
