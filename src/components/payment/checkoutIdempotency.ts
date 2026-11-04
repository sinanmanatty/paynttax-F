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
  return {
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
      pending = null;
      return { kind: "none" };
    },
    /** Freeze a brand-new checkout's key and request just before sending it. */
    start(content: unknown, payload: P): { key: string; payload: P } {
      pending = { key: generate(), payload, content: JSON.stringify(content), warned: false };
      return { key: pending.key, payload };
    },
    settle(outcome: CheckoutOutcome): void {
      if (outcome !== "uncertain") pending = null;
    },
    hasPending: () => pending !== null,
  };
}

// Shared by the Retail and Restaurant POS payment screens (same component).
export const posCheckoutStore = createCheckoutStore<any>();
