import { describe, expect, it } from "vitest";
import { createRetryKey, UNCONFIRMED_SAVE_DETAIL } from "./retryKey";

const counter = () => { let n = 0; return () => `key-${++n}`; };
const lost = () => Promise.reject(new Error("Network Error"));
const keyOf = async (body: { idempotency_key: string }) => body.idempotency_key;

describe("createRetryKey", () => {
  it("resends the same key for an unchanged form after a lost response", async () => {
    const send = createRetryKey(counter());
    await expect(send({ a: 1 }, lost)).rejects.toThrow("Network Error");
    await expect(send({ a: 1 }, keyOf)).resolves.toBe("key-1");
  });

  it("uses a new key after a success or a refusal", async () => {
    const send = createRetryKey(counter());
    await expect(send({ a: 1 }, keyOf)).resolves.toBe("key-1");
    await expect(send({ a: 1 }, () => Promise.reject({ response: { status: 400 } }))).rejects.toBeTruthy();
    await expect(send({ a: 1 }, keyOf)).resolves.toBe("key-3");
  });

  it("warns once when the form changes after an unconfirmed save", async () => {
    const send = createRetryKey(counter());
    await expect(send({ a: 1 }, lost)).rejects.toThrow();
    await expect(send({ a: 2 }, keyOf)).rejects.toThrow(UNCONFIRMED_SAVE_DETAIL);
    await expect(send({ a: 2 }, keyOf)).resolves.toBe("key-2");
  });
});
