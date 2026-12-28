import { useState } from "react";

// One retry key per logical create. The backend returns the first document again for the same key, so a
// save resent after a dropped connection cannot create a second one. An unchanged form reuses the key; an
// edited form gets a new key, after one warning if the earlier save was never confirmed.

export const UNCONFIRMED_SAVE_DETAIL =
  "The previous save was not confirmed and may already exist. Check the list, then save again if it is missing.";

/** No response, a timeout or a server error: the document may have been saved. */
function isUnconfirmed(error: any): boolean {
  const status = error?.response?.status;
  return !error?.response || status === 408 || status >= 500;
}

// crypto.randomUUID only exists on https and localhost; a shop PC opening the app over plain LAN has neither.
export const newKey = () =>
  crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

export function createRetryKey(generate: () => string = newKey) {
  let attempt: { key: string; signature: string; unconfirmed: boolean; warned: boolean } | null = null;
  return async function send<P extends object, T>(
    payload: P,
    request: (body: P & { idempotency_key: string }) => Promise<T>,
    scope: string | number = "",
  ): Promise<T> {
    const signature = JSON.stringify([scope, payload]);
    if (!attempt || attempt.signature !== signature) {
      if (attempt?.unconfirmed && !attempt.warned) {
        attempt.warned = true;
        throw Object.assign(new Error(UNCONFIRMED_SAVE_DETAIL), {
          response: { status: 409, data: { detail: UNCONFIRMED_SAVE_DETAIL } },
        });
      }
      attempt = { key: generate(), signature, unconfirmed: false, warned: false };
    }
    const current = attempt;
    try {
      const result = await request({ ...payload, idempotency_key: current.key });
      attempt = null;
      return result;
    } catch (error) {
      if (isUnconfirmed(error)) current.unconfirmed = true;
      else attempt = null;
      throw error;
    }
  };
}

/** The same rule, one instance per mounted form. */
export function useRetryKey() {
  return useState(() => createRetryKey())[0];
}
