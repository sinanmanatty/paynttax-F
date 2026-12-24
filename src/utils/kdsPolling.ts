// How the kitchen screen keeps up with the server. Every answer holds the whole current state (or "unchanged"), so
// one good answer after an outage shows everything that was missed.

/** Time between two questions while everything works. A new order shows within about this long. */
export const KDS_POLL_MS = 2500;
/** A question without an answer is given up after this, so a dead connection cannot block the next one. */
export const KDS_TIMEOUT_MS = 10000;
const KDS_MAX_WAIT_MS = 10000;

/** Wait before the next question: longer after each failure in a row, never more than 10 seconds. */
export function kdsPollDelay(failures: number): number {
  return Math.min(KDS_POLL_MS * 2 ** Math.min(Math.max(failures, 0), 4), KDS_MAX_WAIT_MS);
}

/** The screen may be missing orders: the last good answer is older than one failed question can explain. */
export function isKdsStale(lastAnswerAt: number | null, now: number): boolean {
  return lastAnswerAt !== null && now - lastAnswerAt > KDS_POLL_MS + KDS_TIMEOUT_MS;
}
