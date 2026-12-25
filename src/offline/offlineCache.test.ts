// @vitest-environment node
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ensureLease, pendingBillCount, syncMasterData, type Fetchers } from "./offlineCacheService";
import { remainingNumbers, saveLease, takeNextNumber, type ServerLease } from "./leaseStore";
import { OfflinePosDb, getOfflineDb } from "./offlineDb";
import { requestPersistentStorage } from "./persistentStorage";

const FUTURE = new Date(Date.now() + 6 * 3600_000).toISOString();
const PAST = new Date(Date.now() - 3600_000).toISOString();

function block(id: number, count: number, expires = FUTURE, terminal = "POS1"): ServerLease {
  return {
    id, terminal_id: terminal, prefix: `${terminal}-`, status: "active", expires_at: expires,
    numbers: Array.from({ length: count }, (_, i) => `${terminal}-${String(id * 100 + i).padStart(4, "0")}`),
  };
}

function fetchers(over: Partial<Fetchers> = {}): Fetchers & { leaseBlock: ReturnType<typeof vi.fn> } {
  let lease = 0;
  return {
    products: async () => [{ id: 1 }, { id: 2 }],
    taxes: async () => [{ id: 9 }],
    customers: async () => [{ id: 5 }],
    leaseBlock: vi.fn(async (_t: string, size: number) => block(++lease, size)),
    ...over,
  } as never;
}

let db: OfflinePosDb;
let n = 0;
beforeEach(() => {
  db = new OfflinePosDb(`test-${++n}`);
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});

describe("syncMasterData", () => {
  it("stores products, taxes and customers", async () => {
    expect(await syncMasterData(db, fetchers())).toEqual({ products: 2, taxes: 1, customers: 1 });
    expect(await db.products.count()).toBe(2);
    expect((await db.meta.get("masterSyncedAt"))?.value).toBeTruthy();
  });

  it("replaces old rows so deleted products disappear", async () => {
    await syncMasterData(db, fetchers());
    await syncMasterData(db, fetchers({ products: async () => [{ id: 2 }] }));
    expect((await db.products.toArray()).map((p) => p.id)).toEqual([2]);
  });

  it("writes nothing if any fetch fails", async () => {
    await syncMasterData(db, fetchers());
    await expect(syncMasterData(db, fetchers({ taxes: async () => { throw new Error("net"); } }))).rejects.toThrow("net");
    expect(await db.products.count()).toBe(2);
    expect(await db.taxes.count()).toBe(1);
  });

  it("never touches leases or queued bills", async () => {
    await saveLease(db, block(1, 5));
    await db.outbox_bills.put({ clientMutationId: "a", invoiceNo: "POS1-0100", payload: {}, createdAt: "x", status: "pending", attempts: 0 });
    await syncMasterData(db, fetchers());
    expect(await db.leases.count()).toBe(1);
    expect(await pendingBillCount(db)).toBe(1);
  });
});

describe("leases", () => {
  it("leases when none exists, then stops while enough remain", async () => {
    const f = fetchers();
    expect(await ensureLease(db, "POS1", f)).toEqual({ leased: true, remaining: 200 });
    expect(await ensureLease(db, "POS1", f)).toEqual({ leased: false, reason: "enough", remaining: 200 });
    expect(f.leaseBlock).toHaveBeenCalledTimes(1);
  });

  it("tops up when fewer than 100 numbers remain", async () => {
    const f = fetchers();
    await ensureLease(db, "POS1", f);
    for (let i = 0; i < 100; i++) await takeNextNumber(db, "POS1");
    expect(await remainingNumbers(db, "POS1")).toBe(100);
    expect((await ensureLease(db, "POS1", f)).leased).toBe(false);
    await takeNextNumber(db, "POS1");
    expect((await ensureLease(db, "POS1", f)).leased).toBe(true);
    expect(await remainingNumbers(db, "POS1")).toBe(299);
  });

  it("does not call the server while offline", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    const f = fetchers();
    expect(await ensureLease(db, "POS1", f)).toEqual({ leased: false, reason: "offline", remaining: 0 });
    expect(f.leaseBlock).not.toHaveBeenCalled();
  });

  it("reports the open-block cap (409) and other errors without throwing", async () => {
    const cap = fetchers({ leaseBlock: async () => { throw { response: { status: 409 } }; } });
    expect((await ensureLease(db, "POS1", cap))).toMatchObject({ leased: false, reason: "cap" });
    const bad = fetchers({ leaseBlock: async () => { throw new Error("500"); } });
    expect((await ensureLease(db, "POS1", bad))).toMatchObject({ leased: false, reason: "error" });
  });

  it("a repeated server response never rewinds a block already in use", async () => {
    await saveLease(db, block(1, 5));
    await takeNextNumber(db, "POS1");
    await saveLease(db, block(1, 5));
    expect(await takeNextNumber(db, "POS1")).toBe("POS1-0101");
  });

  it("hands out numbers in order across blocks and returns null when empty", async () => {
    await saveLease(db, block(1, 2));
    await saveLease(db, block(2, 1));
    const got = [await takeNextNumber(db, "POS1"), await takeNextNumber(db, "POS1"), await takeNextNumber(db, "POS1")];
    expect(got).toEqual(["POS1-0100", "POS1-0101", "POS1-0200"]);
    expect(await takeNextNumber(db, "POS1")).toBeNull();
  });

  it("skips expired blocks and other terminals' blocks", async () => {
    await saveLease(db, block(1, 3, PAST));
    await saveLease(db, block(2, 3, FUTURE, "POS2"));
    expect(await takeNextNumber(db, "POS1")).toBeNull();
    expect(await takeNextNumber(db, "POS2")).toBe("POS2-0200");
  });

  it("never hands out the same number twice under concurrent calls", async () => {
    await saveLease(db, block(1, 30));
    const got = await Promise.all(Array.from({ length: 30 }, () => takeNextNumber(db, "POS1")));
    expect(new Set(got).size).toBe(30);
  });
});

describe("isolation and persistence", () => {
  it("keeps one database per company", async () => {
    const a = getOfflineDb("tenantA");
    const b = getOfflineDb("tenantB");
    await a.products.put({ id: 1 });
    expect(await b.products.count()).toBe(0);
    expect(getOfflineDb("tenantA")).toBe(a);
    await a.delete();
    await b.delete();
  });

  it("requestPersistentStorage handles granted, denied, missing and throwing storage", async () => {
    expect(await requestPersistentStorage({ persisted: async () => false, persist: async () => true })).toBe(true);
    expect(await requestPersistentStorage({ persisted: async () => false, persist: async () => false })).toBe(false);
    expect(await requestPersistentStorage({ persisted: async () => true, persist: async () => false })).toBe(true);
    expect(await requestPersistentStorage(undefined)).toBe(false);
    expect(await requestPersistentStorage({ persisted: async () => { throw new Error("x"); }, persist: async () => true })).toBe(false);
  });
});

describe("terminal number blocks are never re-imported from the server", () => {
  it("gives a second device (or wiped storage) on the same terminal id different numbers", async () => {
    const issued: ServerLease[] = [];
    const shared = fetchers({
      leaseBlock: async (t: string, size: number) => {
        issued.push(block(issued.length + 1, size, FUTURE, t));
        return issued[issued.length - 1];
      },
      // A server listing of open blocks still starts at the first number, used or not.
      activeLeases: async () => issued,
    } as never);
    const second = new OfflinePosDb(`test-second-${n}`);
    try {
      await ensureLease(db, "POS1", shared);
      const first = [await takeNextNumber(db, "POS1"), await takeNextNumber(db, "POS1")];
      await ensureLease(second, "POS1", shared);
      const other = [await takeNextNumber(second, "POS1"), await takeNextNumber(second, "POS1")];
      expect(other.filter((number) => first.includes(number))).toEqual([]);
      expect(issued).toHaveLength(2);
    } finally {
      await second.delete();
    }
  });
});
