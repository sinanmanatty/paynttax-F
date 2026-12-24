// One idempotency key + one frozen request per logical POS checkout.
//
// The backend replays the existing invoice for the same key + identical request and
// answers 409 for the same key + a different request. So when a save's outcome is
// UNCERTAIN (no response / gateway timeout) the original key AND the exact original
// payload (date, tender, bank, items) must be resent -- never rebuilt from the screen.
// A confirmed rejection or a success ends the checkout.

export type CheckoutOutcome = "success" | "rejected" | "uncertain";

type Attempt<P> = { key: string; payload: P; content: string; warned: boolean };

export type CheckoutResume<P> =
  | { kind: "none" }
  | { kind: "resume"; key: string; payload: P }
  | { kind: "conflict" };

/** No HTTP response at all, or a gateway/timeout status: the server may have committed. */
export function isUncertainOutcome(error: any): boolean {
  const status = error?.response?.status;
  if (!error?.response) return true;
  return status === 408 || status === 502 || status === 503 || status === 504;
}

export function createCheckoutStore<P = unknown>(generate: () => string = () => crypto.randomUUID()) {
  let pending: Attempt<P> | null = null;
  // UOM v3 S6: a key reserved before checkout, so a below-minimum price approval can be bound to the sale it
  // will be used on. start() sends the reserved key; it is released only by a successful save, so a refused
  // attempt keeps the approvals already bound to it. Without reserveKey() the store works exactly as before.
  let reserved: string | null = null;
  return {
    /** Key the next new checkout will use (created on first call, kept until a successful save). */
    reserveKey(): string {
      if (!reserved) reserved = pending ? pending.key : generate();
      return reserved;
    },
    /** The reserved key, or null when nothing reserved one (the checkout then runs exactly as before). */
    peekReservedKey(): string | null {
      return reserved;
    },
    /** A held sale with a price request is back on screen: Save must send the key the request is bound to. */
    adoptKey(key: string): void {
      reserved = key;
    },
    /** The sale left the screen unsaved, so the next one must not take its key. An unconfirmed attempt stays
     *  pending: sending that same sale again still cannot duplicate it. */
    releaseKey(): void {
      reserved = null;
    },
    /** Call first. `content` = the sale itself (items, customer, discount, kots), not tender/date. */
    resume(content: unknown): CheckoutResume<P> {
      if (!pending) return { kind: "none" };
      const sig = JSON.stringify(content);
      if (pending.content === sig) return { kind: "resume", key: pending.key, payload: pending.payload };
      if (!pending.warned) {
        // The sale was edited after an unconfirmed save: tell the cashier once, then allow it.
        pending.warned = true;
        return { kind: "conflict" };
      }
      // The earlier attempt may have been saved: its key must never carry a different sale, so the reserved
      // key (and the approvals bound to it) goes with it.
      if (reserved === pending.key) reserved = null;
      pending = null;
      return { kind: "none" };
    },
    /** Freeze a brand-new checkout's key and request just before sending it. */
    start(content: unknown, payload: P): { key: string; payload: P } {
      pending = { key: reserved ?? generate(), payload, content: JSON.stringify(content), warned: false };
      return { key: pending.key, payload };
    },
    settle(outcome: CheckoutOutcome): void {
      if (outcome !== "uncertain") pending = null;
      if (outcome === "success") reserved = null;
    },
    hasPending: () => pending !== null,
  };
}

// Shared by the Retail and Restaurant POS payment screens (same component).
export const posCheckoutStore = createCheckoutStore<any>();

export const SETTLE_CONFLICT_DETAIL =
  "The previous settlement of a different bill was not confirmed and may already exist. "
  + "Check Invoice History, then press Settle again to bill this order.";

/**
 * UOM v3 S6: send a checkout with the store's reserved key as its idempotency key. With no reserved key the
 * request goes out unchanged (no key), exactly as before. With one, the retail-POS rules apply: an unconfirmed
 * attempt is resent byte-for-byte under its key, a changed sale after an unconfirmed attempt is refused once
 * and then gets a new key, a refused attempt keeps the key, and a success releases it.
 */
export async function sendWithReservedKey<P extends object, T>(
  store: ReturnType<typeof createCheckoutStore<P>>, content: unknown, body: P,
  send: (request: P & { idempotency_key?: string }) => Promise<T>,
): Promise<T> {
  if (store.peekReservedKey() == null) return send(body);
  const resumed = store.resume(content);
  if (resumed.kind === "conflict") {
    throw Object.assign(new Error(SETTLE_CONFLICT_DETAIL),
                        { response: { status: 409, data: { detail: SETTLE_CONFLICT_DETAIL } } });
  }
  const request = resumed.kind === "resume" ? { key: resumed.key, payload: resumed.payload } : store.start(content, body);
  try {
    const out = await send({ ...request.payload, idempotency_key: request.key });
    store.settle("success");
    return out;
  } catch (error) {
    store.settle(isUncertainOutcome(error) ? "uncertain" : "rejected");
    throw error;
  }
}
