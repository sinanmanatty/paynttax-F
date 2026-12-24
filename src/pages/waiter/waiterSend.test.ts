import { beforeEach, describe, expect, it, vi } from "vitest";
import { CHANGED_AFTER_LOST_ANSWER, forgetPendingSend, NO_ANSWER, readPendingSend, sendOnce } from "./waiterSend";

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
};
const lost = () => Promise.reject(new Error("Network Error"));
const refused = (status: number) => () => Promise.reject({ response: { status, data: { detail: "no" } } });

describe("waiter send", () => {
  let store: ReturnType<typeof memory>;
  let keys: number;
  const key = () => `key-${++keys}`;
  const send = (order: unknown, how: (body: any) => Promise<any>, payload: any = { items: order }) =>
    sendOnce(store, "t1_send", order, payload, how, key);

  beforeEach(() => {
    store = memory();
    keys = 0;
  });

  it("sends a new order under a new key each time", async () => {
    const ok = vi.fn().mockResolvedValue("kot");
    await send(["tea"], ok);
    await send(["tea"], ok); // a second round of the same dish is a new order
    expect(ok.mock.calls.map(([b]) => b.idempotency_key)).toEqual(["key-1", "key-2"]);
    expect(readPendingSend(store, "t1_send")).toBeNull();
  });

  it("repeats an unanswered order exactly, also after a reload", async () => {
    await expect(send(["tea"], lost, { items: ["tea"], rate: 10 })).rejects.toThrow(NO_ANSWER);
    const again = vi.fn().mockResolvedValue("kot");
    await send(["tea"], again, { items: ["tea"], rate: 12 }); // rebuilt with a new menu price: the first body still goes
    expect(again).toHaveBeenCalledWith({ items: ["tea"], rate: 10, idempotency_key: "key-1" });
  });

  it("warns once when the order changed after a lost answer, then sends it as a new order", async () => {
    await expect(send(["tea"], lost)).rejects.toThrow(NO_ANSWER);
    const ok = vi.fn().mockResolvedValue("kot");
    await expect(send(["tea", "dosa"], ok)).rejects.toThrow(CHANGED_AFTER_LOST_ANSWER);
    expect(ok).not.toHaveBeenCalled();
    await send(["tea", "dosa"], ok);
    expect(ok).toHaveBeenCalledWith({ items: ["tea", "dosa"], idempotency_key: "key-2" });
  });

  it("keeps the key for a gateway timeout and drops it after a clear refusal", async () => {
    await expect(send(["tea"], refused(504))).rejects.toThrow(NO_ANSWER);
    expect(readPendingSend(store, "t1_send")?.key).toBe("key-1");
    await expect(send(["tea"], refused(409))).rejects.toMatchObject({ response: { status: 409 } });
    expect(readPendingSend(store, "t1_send")).toBeNull();
  });

  it("treats the same dishes as a new order once the waiter emptied the cart", async () => {
    await expect(send(["tea"], lost)).rejects.toThrow(NO_ANSWER);
    forgetPendingSend(store, "t1_send");
    const ok = vi.fn().mockResolvedValue("kot");
    await send(["tea"], ok);
    expect(ok.mock.calls[0][0].idempotency_key).toBe("key-2");
  });

  it("ignores damaged stored data", () => {
    store.setItem("t1_send", "{oops");
    expect(readPendingSend(store, "t1_send")).toBeNull();
  });
});
