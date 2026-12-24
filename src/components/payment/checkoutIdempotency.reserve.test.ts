import { describe, expect, it, vi } from "vitest";
import { createCheckoutStore, SETTLE_CONFLICT_DETAIL, sendWithReservedKey } from "./checkoutIdempotency";

const counter = () => {
  let n = 0;
  return () => `key-${++n}`;
};
const content = (qty: number) => ({ items: [[1, qty]], customer: null });

// UOM v3 S6: a price approval is bound to the key the checkout will send.
describe("reserved checkout key", () => {
  it("is the key that start() sends, and stays after a refused save", () => {
    const store = createCheckoutStore(counter());
    const reserved = store.reserveKey();
    expect(store.reserveKey()).toBe(reserved);
    expect(store.start(content(1), {}).key).toBe(reserved);
    store.settle("rejected");
    expect(store.start(content(2), {}).key).toBe(reserved);   // approvals stay valid for the corrected sale
  });

  it("is released by a successful save", () => {
    const store = createCheckoutStore(counter());
    const reserved = store.reserveKey();
    store.start(content(1), {});
    store.settle("success");
    expect(store.reserveKey()).not.toBe(reserved);
    expect(store.start(content(1), {}).key).not.toBe(reserved);
  });

  it("is dropped when an unconfirmed sale is replaced by a different one", () => {
    const store = createCheckoutStore(counter());
    const reserved = store.reserveKey();
    store.start(content(1), {});
    store.settle("uncertain");
    expect(store.resume(content(2)).kind).toBe("conflict");
    expect(store.resume(content(2)).kind).toBe("none");
    expect(store.start(content(2), {}).key).not.toBe(reserved);   // never reuse a key that may be saved
  });

  it("is taken back by a held sale, and not passed on by one that left the screen", () => {
    const store = createCheckoutStore(counter());
    const held = store.reserveKey();
    store.releaseKey();
    expect(store.reserveKey()).not.toBe(held);
    store.adoptKey(held);
    expect(store.start(content(1), {}).key).toBe(held);
  });

  it("changes nothing when no key is reserved", () => {
    const store = createCheckoutStore(counter());
    expect(store.start(content(1), {}).key).toBe("key-1");
    store.settle("rejected");
    expect(store.start(content(1), {}).key).toBe("key-2");
  });
});

// UOM v3 S6: restaurant POS settle (legacy createInvoice and POS V2 settlePosOrder) uses this helper.
describe("sendWithReservedKey (restaurant settle)", () => {
  const ok = (body: any) => Promise.resolve({ sent: body });
  const refused = () => Promise.reject({ response: { status: 409, data: { detail: "below minimum" } } });
  const lost = () => Promise.reject({});            // no response: outcome unknown

  it("sends the request unchanged while no key is reserved (enforcement off)", async () => {
    const store = createCheckoutStore<any>(counter());
    const send = vi.fn(ok);
    await sendWithReservedKey(store, content(1), { order: 5 }, send);
    expect(send).toHaveBeenCalledWith({ order: 5 });
  });

  it("propagates the reserved key, then releases it after success", async () => {
    const store = createCheckoutStore<any>(counter());
    const key = store.reserveKey();
    const send = vi.fn(ok);
    await sendWithReservedKey(store, content(1), { order: 5 }, send);
    expect(send).toHaveBeenCalledWith({ order: 5, idempotency_key: key });
    expect(store.peekReservedKey()).toBeNull();
  });

  it("keeps the key after a refused settle so the corrected bill keeps its approvals", async () => {
    const store = createCheckoutStore<any>(counter());
    const key = store.reserveKey();
    await expect(sendWithReservedKey(store, content(1), { order: 5 }, refused)).rejects.toBeTruthy();
    const send = vi.fn(ok);
    await sendWithReservedKey(store, content(2), { order: 5, fixed: true }, send);
    expect(send).toHaveBeenCalledWith({ order: 5, fixed: true, idempotency_key: key });
  });

  it("resends an unconfirmed settle byte-for-byte under the same key", async () => {
    const store = createCheckoutStore<any>(counter());
    const key = store.reserveKey();
    await expect(sendWithReservedKey(store, content(1), { order: 5, tender: 100 }, lost)).rejects.toBeTruthy();
    const send = vi.fn(ok);
    await sendWithReservedKey(store, content(1), { order: 5, tender: 200 }, send);
    expect(send).toHaveBeenCalledWith({ order: 5, tender: 100, idempotency_key: key });
  });

  it("refuses once, then uses a new key, when the bill changed after an unconfirmed settle", async () => {
    const store = createCheckoutStore<any>(counter());
    const key = store.reserveKey();
    await expect(sendWithReservedKey(store, content(1), { order: 5 }, lost)).rejects.toBeTruthy();
    await expect(sendWithReservedKey(store, content(2), { order: 5 }, ok))
      .rejects.toMatchObject({ response: { status: 409, data: { detail: SETTLE_CONFLICT_DETAIL } } });
    const send = vi.fn(ok);
    await sendWithReservedKey(store, content(2), { order: 5 }, send);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).not.toHaveProperty("idempotency_key", key);
  });
});

