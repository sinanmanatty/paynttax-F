// Local IndexedDB for offline POS billing (Route B, phase 2).
//
// One database per company (admin id): two companies signing in on the same browser never
// share cached products or queued bills. Read-only master data is replaced wholesale on sync;
// `leases` and `outbox_bills` are written by the terminal and must never be cleared by a sync.
import Dexie, { type Table } from "dexie";

export const OFFLINE_DB_PREFIX = "paynttax-offline";

export interface CachedRecord {
  id: number;
  [field: string]: unknown;
}

export interface LeaseRecord {
  id: number;            // server lease id
  terminalId: string;
  prefix: string;
  numbers: string[];     // every number in the block, in order
  nextIndex: number;     // next unused position in `numbers`
  expiresAt: string;     // ISO, server clock
  status: "active" | "closed" | "expired";
}

export type OutboxStatus = "pending" | "synced" | "conflict";

export interface OutboxBill {
  clientMutationId: string;   // sent as the invoice idempotency key
  invoiceNo: string;          // leased number printed on the receipt
  payload: unknown;
  createdAt: string;
  status: OutboxStatus;
  attempts: number;
  lastError?: string;
  errorCode?: string;         // conflict code from the server, e.g. NUMBER_VOIDED
  serverInvoiceId?: number;   // set once synced
  serverInvoiceNo?: string;   // the number the server holds (differs if it was posted online first)
  syncedAt?: string;
}

export interface MetaRecord {
  key: string;
  value: unknown;
}

export class OfflinePosDb extends Dexie {
  products!: Table<CachedRecord, number>;
  taxes!: Table<CachedRecord, number>;
  customers!: Table<CachedRecord, number>;
  leases!: Table<LeaseRecord, number>;
  outbox_bills!: Table<OutboxBill, string>;
  meta!: Table<MetaRecord, string>;

  constructor(adminId: number | string) {
    super(`${OFFLINE_DB_PREFIX}-${adminId}`);
    this.version(1).stores({
      products: "id",
      taxes: "id",
      customers: "id",
      leases: "id, terminalId, status",
      outbox_bills: "clientMutationId, status, createdAt",
      meta: "key",
    });
  }
}

const open = new Map<string, OfflinePosDb>();

export function getOfflineDb(adminId: number | string): OfflinePosDb {
  const key = String(adminId);
  let db = open.get(key);
  if (!db) {
    db = new OfflinePosDb(adminId);
    open.set(key, db);
  }
  return db;
}
