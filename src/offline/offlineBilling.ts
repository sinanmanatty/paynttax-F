// Offline retail billing (Route B, phase 3). Pure IndexedDB logic, no HTTP and no React, so it
// can be unit tested. A bill saved here takes the next leased invoice number, is stored in the
// outbox with its idempotency key, and waits for the sync step (phase 4) to post it.
import type { OfflinePosDb, OutboxBill } from "./offlineDb";
import { takeNextNumber } from "./leaseStore";

export const TERMINAL_STORAGE_KEY = "paynttax.terminalId";
// Server accepts 1-12 letters/digits only (terminalLeaseService._clean_terminal), so no hyphen.
export const DEFAULT_TERMINAL_ID = "POS1";
const TERMINAL_RE = /^[A-Za-z0-9]{1,12}$/;

type StorageLike = Pick<Storage, "getItem">;
type StorageWritable = Pick<Storage, "getItem" | "setItem">;

export function getTerminalId(storage?: StorageLike): string {
  try {
    const s = storage ?? (typeof localStorage === "undefined" ? undefined : localStorage);
    const raw = (s?.getItem(TERMINAL_STORAGE_KEY) ?? "").trim();
    return TERMINAL_RE.test(raw) ? raw.toUpperCase() : DEFAULT_TERMINAL_ID;
  } catch {
    return DEFAULT_TERMINAL_ID;
  }
}

/** Set and persist terminal ID if valid (1-12 letters/digits). Returns true on success. */
export function setTerminalId(newId: string, storage?: StorageWritable): boolean {
  const clean = (newId || "").trim().toUpperCase();
  if (!TERMINAL_RE.test(clean)) return false;
  try {
    const s = storage ?? (typeof localStorage === "undefined" ? undefined : localStorage);
    s?.setItem(TERMINAL_STORAGE_KEY, clean);
    return true;
  } catch {
    return false;
  }
}

/** Company (admin) id the offline DB is keyed by: the admin's own id, or a staff user's admin_id. */
export function getTenantId(storage?: StorageLike): number | null {
  try {
    const s = storage ?? (typeof localStorage === "undefined" ? undefined : localStorage);
    const user = JSON.parse(s?.getItem("user") ?? "null");
    const id = Number(user?.admin_id ?? user?.id);
    return Number.isInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

export const isBrowserOffline = () => typeof navigator !== "undefined" && navigator.onLine === false;

/** True when a request failed because the server could not be reached at all (no HTTP response). */
export function isNetworkFailure(error: unknown): boolean {
  const e = error as { response?: unknown; code?: string; request?: unknown } | null;
  if (!e || e.response) return false;
  return e.code === "ERR_NETWORK" || e.code === "ECONNABORTED" || Boolean(e.request) || isBrowserOffline();
}

export class OutOfNumbersError extends Error {
  constructor() {
    super("No invoice numbers left for offline billing. Reconnect to get a new block.");
    this.name = "OutOfNumbersError";
  }
}

/**
 * Offline billing supports plain cash retail sales only: no KOT-linked bills, no credit, no
 * split tender (those need server-side checks that cannot run offline). Returns the reason it
 * is not allowed, or null when it is.
 */
/** Why this sale cannot be billed offline, or null. `modes`: the sale's tenders (all parts of a split).
 *  Cash, UPI, card and bank are taken offline, the cashier confirming the money on the shop's own QR or card
 *  machine (2026-12-25, as Shopify POS takes manual payments offline). Credit needs the server: the customer's
 *  limit and balance cannot be checked without it. */
export function offlineBlockReason(opts: { hasKotContext: boolean; modes: string[] }): string | null {
  if (opts.hasKotContext) return "KOT bills need a connection.";
  if (opts.modes.some((mode) => ["credit", "customer_credit"].includes(String(mode || "").trim().toLowerCase()))) {
    return "Credit sales need a connection. Use cash, UPI, card or bank.";
  }
  return null;
}

export interface QueuedBill {
  invoiceNo: string;
  clientMutationId: string;
  duplicate: boolean;
}

/**
 * Take the next leased number and queue the bill, atomically: a crash can never burn a number
 * without a bill or queue a bill without a number. Saving the same clientMutationId twice
 * returns the first result and takes no second number.
 */
export async function queueOfflineBill(
  db: OfflinePosDb,
  input: { terminalId: string; clientMutationId: string; payload: Record<string, unknown>; now?: number },
): Promise<QueuedBill> {
  const now = input.now ?? Date.now();
  return db.transaction("rw", db.leases, db.outbox_bills, async () => {
    const existing = await db.outbox_bills.get(input.clientMutationId);
    if (existing) return { invoiceNo: existing.invoiceNo, clientMutationId: existing.clientMutationId, duplicate: true };
    const invoiceNo = await takeNextNumber(db, input.terminalId, now);
    if (!invoiceNo) throw new OutOfNumbersError();
    const createdAt = new Date(now).toISOString();
    const bill: OutboxBill = {
      clientMutationId: input.clientMutationId,
      invoiceNo,
      payload: { ...input.payload, invoice_no: invoiceNo, terminal_id: input.terminalId, idempotency_key: input.clientMutationId, offline_created_at: createdAt },
      createdAt,
      status: "pending",
      attempts: 0,
    };
    await db.outbox_bills.add(bill);
    return { invoiceNo, clientMutationId: bill.clientMutationId, duplicate: false };
  });
}
