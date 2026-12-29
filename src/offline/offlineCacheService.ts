// Offline cache sync + terminal lease top-up (Route B, phase 2). Network access is injected
// so the logic is testable without a server; `defaultFetchers` wires the real API services.
import type { OfflinePosDb } from "./offlineDb";
import { LOW_WATERMARK, remainingNumbers, saveLease, type ServerLease } from "./leaseStore";
import { serverReachable } from "./serverReach";

export interface Fetchers {
  products: () => Promise<Array<{ id: number }>>;
  taxes: () => Promise<Array<{ id: number }>>;
  customers: () => Promise<Array<{ id: number }>>;
  leaseBlock: (terminalId: string, size: number) => Promise<ServerLease>;
}

/** Numbers taken at a time (the server allows up to 200): enough for a busy day without internet. */
export const LEASE_SIZE = 200;

const isOnline = () => serverReachable() && (typeof navigator === "undefined" || navigator.onLine !== false);

export async function defaultFetchers(): Promise<Fetchers> {
  // loaded lazily so unit tests never pull in the axios/auth stores
  const [{ getProducts }, { getAllTaxes }, { getAllCustomers }, { default: api }] = await Promise.all([
    import("../services/creations/productService"),
    import("../services/creations/taxService"),
    import("../services/creations/customerService"),
    import("../api/api"),
  ]);
  return {
    products: async () => (await getProducts()).data?.data ?? [],
    taxes: async () => {
      const body = (await getAllTaxes({ status: "Active" })).data;
      return body?.data ?? body ?? [];
    },
    customers: async () => {
      const body = await getAllCustomers(); // already unwrapped to response.data by customerService
      return body?.data ?? body ?? [];
    },
    leaseBlock: async (terminalId, size) =>
      (await api.post("/terminals/lease", { terminal_id: terminalId, size })).data.data,
  };
}

/** Replace the read-only master data. All three fetches must succeed or nothing is written. */
export async function syncMasterData(db: OfflinePosDb, f: Fetchers): Promise<{ products: number; taxes: number; customers: number }> {
  const [products, taxes, customers] = await Promise.all([f.products(), f.taxes(), f.customers()]);
  await db.transaction("rw", db.products, db.taxes, db.customers, db.meta, async () => {
    await Promise.all([db.products.clear(), db.taxes.clear(), db.customers.clear()]);
    await Promise.all([
      db.products.bulkPut(products as never[]),
      db.taxes.bulkPut(taxes as never[]),
      db.customers.bulkPut(customers as never[]),
    ]);
    await db.meta.put({ key: "masterSyncedAt", value: new Date().toISOString() });
  });
  return { products: products.length, taxes: taxes.length, customers: customers.length };
}

export type LeaseOutcome =
  | { leased: true; remaining: number }
  | { leased: false; reason: "enough" | "offline" | "cap" | "error"; remaining: number };

const inFlightLeaseByTerminal = new Map<string, Promise<LeaseOutcome>>();

/** Lease a new block when no active block exists or fewer than LOW_WATERMARK numbers remain. */
export async function ensureLease(db: OfflinePosDb, terminalId: string, f: Fetchers, now = Date.now()): Promise<LeaseOutcome> {
  const flightKey = `${db.name}:${terminalId}`;
  const existingCall = inFlightLeaseByTerminal.get(flightKey);
  if (existingCall) return existingCall;

  const task = (async (): Promise<LeaseOutcome> => {
    const remaining = await remainingNumbers(db, terminalId, now);
    if (remaining >= LOW_WATERMARK) return { leased: false, reason: "enough", remaining };
    if (!isOnline()) return { leased: false, reason: "offline", remaining };
    // Never re-import blocks the server lists as open: it cannot know which numbers were
    // already printed offline, so another till (or wiped storage) would reuse them.
    try {
      await saveLease(db, await f.leaseBlock(terminalId, LEASE_SIZE));
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      return { leased: false, reason: status === 409 ? "cap" : "error", remaining };
    }
    return { leased: true, remaining: await remainingNumbers(db, terminalId, now) };
  })();

  inFlightLeaseByTerminal.set(flightKey, task);
  try {
    return await task;
  } finally {
    inFlightLeaseByTerminal.delete(flightKey);
  }
}

export async function pendingBillCount(db: OfflinePosDb): Promise<number> {
  return db.outbox_bills.where("status").equals("pending").count();
}
