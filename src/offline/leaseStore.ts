// Number-lease bookkeeping on top of the offline DB. Pure IndexedDB logic, no HTTP.
import type { LeaseRecord, OfflinePosDb } from "./offlineDb";

export const LOW_WATERMARK = 100;

export interface ServerLease {
  id: number;
  terminal_id: string;
  prefix: string;
  numbers: string[];
  expires_at: string;
  status: LeaseRecord["status"];
}

// The server sends a lease's expiry in UTC without a zone ("2026-12-26T00:30:00"), which a browser reads as its own
// local time: in India a block then ended 5h30 early, before the next morning (2026-12-25).
const asUtc = (value: string) => (/(?:[zZ]|[+-]\d\d:?\d\d)$/.test(value) ? value : `${value}Z`);

export function toLeaseRecord(s: ServerLease): LeaseRecord {
  return {
    id: s.id, terminalId: s.terminal_id, prefix: s.prefix, numbers: s.numbers,
    nextIndex: 0, expiresAt: asUtc(s.expires_at), status: s.status === "active" ? "active" : s.status,
  };
}

const usable = (l: LeaseRecord, now: number) =>
  l.status === "active" && l.nextIndex < l.numbers.length && Date.parse(asUtc(l.expiresAt)) > now;

/** Numbers this terminal can still print offline, across all of its usable blocks. */
export async function remainingNumbers(db: OfflinePosDb, terminalId: string, now = Date.now()): Promise<number> {
  const leases = await db.leases.where("terminalId").equals(terminalId).toArray();
  return leases.filter((l) => usable(l, now)).reduce((n, l) => n + (l.numbers.length - l.nextIndex), 0);
}

export async function saveLease(db: OfflinePosDb, lease: ServerLease): Promise<void> {
  // never overwrite a block we already started consuming (a repeated response must not rewind it)
  const existing = await db.leases.get(lease.id);
  if (!existing) await db.leases.put(toLeaseRecord(lease));
}

/**
 * Take the next unused number, oldest usable block first. Runs in one read-write transaction,
 * so two tabs on the same terminal cannot hand out the same number. Returns null when the
 * terminal is out of numbers (cashier must reconnect to lease more).
 */
export async function takeNextNumber(db: OfflinePosDb, terminalId: string, now = Date.now()): Promise<string | null> {
  return db.transaction("rw", db.leases, async () => {
    const leases = (await db.leases.where("terminalId").equals(terminalId).toArray())
      .filter((l) => usable(l, now))
      .sort((a, b) => a.id - b.id);
    const lease = leases[0];
    if (!lease) return null;
    const number = lease.numbers[lease.nextIndex];
    await db.leases.update(lease.id, { nextIndex: lease.nextIndex + 1 });
    return number;
  });
}
