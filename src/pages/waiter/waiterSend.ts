// Sending an order to the kitchen once, also when the Wi-Fi drops while it is on its way.
//
// Each send has its own key. The server answers a repeated key + request with the KOT it already made, so an order
// whose answer was lost can be sent again without a second ticket or a second stock deduction. The unanswered send is
// kept on the phone with the table's draft: it survives going back to the tables or reloading the page.
import { isUncertainOutcome } from "../../components/payment/checkoutIdempotency";

/** No answer after this counts as "not known"; pressing Send again is safe. */
export const SEND_TIMEOUT_MS = 20000;

export type PendingSend = { key: string; content: string; payload: Record<string, unknown>; warned?: boolean };
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const CHANGED_AFTER_LOST_ANSWER =
  "The last send of this table got no answer and may already be in the kitchen. Check the sent items, then press Send " +
  "again to send this changed order.";
export const NO_ANSWER =
  "No answer from the server. The order may already be in the kitchen. Press Send again: it will not be sent twice.";

export function newSendKey(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function readPendingSend(store: Store, name: string): PendingSend | null {
  try {
    const value = JSON.parse(store.getItem(name) ?? "null");
    return value && typeof value.key === "string" && typeof value.content === "string" && value.payload ? value : null;
  } catch {
    return null;
  }
}

function write(store: Store, name: string, value: PendingSend | null) {
  try {
    if (value) store.setItem(name, JSON.stringify(value));
    else store.removeItem(name);
  } catch {
    // Private mode or full storage: the send still works, only a reload forgets the key.
  }
}

/** The unanswered order was removed from the cart: whatever comes next is a new order. */
export const forgetPendingSend = (store: Store, name: string) => write(store, name, null);

/**
 * Sends `payload` for the order `content`. The same order as the unanswered one goes out again byte for byte under its
 * key. A changed order is refused once (CHANGED_AFTER_LOST_ANSWER), then sent under a new key.
 */
export async function sendOnce<T>(
  store: Store,
  name: string,
  order: unknown,
  payload: Record<string, unknown>,
  send: (body: Record<string, unknown>) => Promise<T>,
  makeKey: () => string = newSendKey,
): Promise<T> {
  const content = JSON.stringify(order);
  const pending = readPendingSend(store, name);
  if (pending && pending.content !== content && !pending.warned) {
    write(store, name, { ...pending, warned: true });
    throw new Error(CHANGED_AFTER_LOST_ANSWER);
  }
  const attempt = pending?.content === content ? pending : { key: makeKey(), content, payload };
  write(store, name, attempt);
  try {
    const answer = await send({ ...attempt.payload, idempotency_key: attempt.key });
    write(store, name, null);
    return answer;
  } catch (error) {
    if (!isUncertainOutcome(error)) {
      write(store, name, null); // the server said no: nothing was saved
      throw error;
    }
    throw new Error(NO_ANSWER, { cause: error });
  }
}
