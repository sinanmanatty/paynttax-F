// Drains the offline outbox to POST /sale/sync-offline (Route B, phase 5). Pure IndexedDB +
// an injected `post`, so it is unit testable without a server.
//
// Rules:
//  * strictly oldest first (createdAt, then invoice number)
//  * 2xx           -> synced (records the server invoice id/number)
//  * 409 / other 4xx -> conflict (the bill needs a person; later bills still go on)
//  * network / 5xx / 408 / 429 / 401 -> stop here, bill stays pending, retry later
import type { OfflinePosDb, OutboxBill } from "./offlineDb";

export type SyncPost = (payload: unknown) => Promise<{ status?: number; data?: any }>;

export interface SyncSummary {
  synced: number;
  conflicts: number;
  stopped: boolean;   // true when a transient failure ended the run early
  remaining: number;  // bills still pending
}

export async function defaultSyncPost(): Promise<SyncPost> {
  const { default: api } = await import("../api/api");
  return (payload) => api.post("/sale/sync-offline", payload);
}

interface ErrorInfo { status?: number; code: string; message: string }

function describe(err: unknown): ErrorInfo {
  const e = err as { response?: { status?: number; data?: any }; message?: string } | null;
  const status = e?.response?.status;
  const detail = e?.response?.data?.detail;
  if (detail && typeof detail === "object" && !Array.isArray(detail)) {
    return { status, code: String(detail.code ?? `HTTP_${status}`), message: String(detail.message ?? e?.message ?? "Rejected") };
  }
  const message = Array.isArray(detail)
    ? detail.map((d: any) => d?.msg ?? JSON.stringify(d)).join("; ")
    : typeof detail === "string" ? detail : e?.message ?? "Request failed";
  return { status, code: status ? `HTTP_${status}` : "NETWORK", message };
}

/** True when retrying later can succeed: no response, server errors, throttling, expired login. */
const isTransient = (status?: number) =>
  status === undefined || status >= 500 || status === 408 || status === 429 || status === 401;

const running = new WeakMap<OfflinePosDb, Promise<SyncSummary>>();

/** Drain pending bills. Concurrent calls on the same database share one run. */
export function syncOutbox(db: OfflinePosDb, post: SyncPost, now: () => Date = () => new Date()): Promise<SyncSummary> {
  const active = running.get(db);
  if (active) return active;
  const run = drain(db, post, now).finally(() => running.delete(db));
  running.set(db, run);
  return run;
}

async function drain(db: OfflinePosDb, post: SyncPost, now: () => Date): Promise<SyncSummary> {
  const pending = (await db.outbox_bills.where("status").equals("pending").toArray())
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.invoiceNo.localeCompare(b.invoiceNo));
  let synced = 0;
  let conflicts = 0;
  let stopped = false;

  for (const bill of pending) {
    try {
      const res = await post(bill.payload);
      const inv = res?.data?.data ?? {};
      await db.outbox_bills.update(bill.clientMutationId, {
        status: "synced",
        attempts: bill.attempts + 1,
        serverInvoiceId: inv.id,
        serverInvoiceNo: inv.invoice_no,
        syncedAt: now().toISOString(),
        lastError: undefined,
        errorCode: undefined,
      } as Partial<OutboxBill>);
      synced++;
    } catch (err) {
      const info = describe(err);
      if (isTransient(info.status)) {
        await db.outbox_bills.update(bill.clientMutationId, { attempts: bill.attempts + 1, lastError: info.message });
        stopped = true;
        break;
      }
      await db.outbox_bills.update(bill.clientMutationId, {
        status: "conflict", attempts: bill.attempts + 1, errorCode: info.code, lastError: info.message,
      });
      conflicts++;
    }
  }
  const remaining = await db.outbox_bills.where("status").equals("pending").count();
  return { synced, conflicts, stopped, remaining };
}

export const conflictCount = (db: OfflinePosDb) => db.outbox_bills.where("status").equals("conflict").count();

export const listConflicts = async (db: OfflinePosDb) =>
  (await db.outbox_bills.where("status").equals("conflict").toArray()).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
