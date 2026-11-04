import { describe, expect, it } from "vitest";
import { createCheckoutStore, isUncertainOutcome } from "./checkoutIdempotency";

const counter = () => {
  let n = 0;
  return () => `key-${++n}`;
};
const content = (qty: number) => ({ items: [[1, qty]], customer: null });
const payload = (extra: object = {}) => ({ invoice_date: "2026-11-04", payments: [{ mode: "Cash", amount: 20 }], ...extra });

describe("POS checkout idempotency store", () => {
  it("starts with nothing pending", () => {
    expect(createCheckoutStore().resume(content(2)).kind).toBe("none");
  });

  it("after an uncertain result, retry resends the ORIGINAL key and payload", () => {
    const store = createCheckoutStore<ReturnType<typeof payload>>(counter());
    const original = payload();
    const sent = store.start(content(2), original);
    store.settle("uncertain");
    const retry = store.resume(content(2));
    expect(retry).toEqual({ kind: "resume", key: sent.key, payload: original });
  });

  it("ignores changed date / cash tendered on retry (they are not sale content)", () => {
    const store = createCheckoutStore<ReturnType<typeof payload>>(counter());
    const original = payload({ invoice_date: "2026-11-04" });
    const sent = store.start(content(2), original);
    store.settle("uncertain");
    const retry = store.resume(content(2)); // midnight passed, tender edited: content unchanged
    expect(retry.kind).toBe("resume");
    if (retry.kind === "resume") {
      expect(retry.key).toBe(sent.key);
      expect(retry.payload.invoice_date).toBe("2026-11-04");
      expect(retry.payload.payments[0].amount).toBe(20);
    }
  });

  it("success ends the checkout so the next sale gets a new key", () => {
    const store = createCheckoutStore<ReturnType<typeof payload>>(counter());
    const first = store.start(content(2), payload());
    store.settle("success");
    expect(store.resume(content(2)).kind).toBe("none");
    expect(store.start(content(2), payload()).key).not.toBe(first.key);
  });

  it("a confirmed rejection ends the checkout (nothing was saved)", () => {
    const store = createCheckoutStore<ReturnType<typeof payload>>(counter());
    store.start(content(2), payload());
    store.settle("rejected");
    expect(store.resume(content(2)).kind).toBe("none");
  });

  it("an edited sale after an unconfirmed save warns once, then proceeds as a new sale", () => {
    const store = createCheckoutStore<ReturnType<typeof payload>>(counter());
    const first = store.start(content(2), payload());
    store.settle("uncertain");
    expect(store.resume(content(3)).kind).toBe("conflict");
    expect(store.hasPending()).toBe(true);
    expect(store.resume(content(3)).kind).toBe("none");
    expect(store.start(content(3), payload()).key).not.toBe(first.key);
  });

  it("repeated uncertain retries keep the same key", () => {
    const store = createCheckoutStore<ReturnType<typeof payload>>(counter());
    const first = store.start(content(2), payload());
    store.settle("uncertain");
    for (let i = 0; i < 3; i++) {
      const r = store.resume(content(2));
      expect(r.kind === "resume" && r.key).toBe(first.key);
      store.settle("uncertain");
    }
  });
});

describe("isUncertainOutcome", () => {
  it("treats no response and gateway statuses as uncertain", () => {
    expect(isUncertainOutcome(new Error("Network Error"))).toBe(true);
    expect(isUncertainOutcome({ code: "ECONNABORTED" })).toBe(true);
    for (const status of [408, 502, 503, 504]) expect(isUncertainOutcome({ response: { status } })).toBe(true);
  });
  it("treats server answers as confirmed rejections", () => {
    for (const status of [400, 403, 404, 409, 422, 500]) expect(isUncertainOutcome({ response: { status } })).toBe(false);
  });
});
