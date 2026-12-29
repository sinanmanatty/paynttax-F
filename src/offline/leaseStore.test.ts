// @vitest-environment node
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { OfflinePosDb } from "./offlineDb";
import { remainingNumbers, saveLease, toLeaseRecord, type ServerLease } from "./leaseStore";

const lease = (expires_at: string): ServerLease =>
  ({ id: 1, terminal_id: "POS1", prefix: "POS1-", numbers: ["POS1-0001", "POS1-0002"], expires_at, status: "active" });

describe("lease expiry", () => {
  it("reads the server's zone-less expiry as UTC", () => {
    expect(toLeaseRecord(lease("2026-12-26T00:30:00")).expiresAt).toBe("2026-12-26T00:30:00Z");
    expect(toLeaseRecord(lease("2026-12-26T00:30:00+05:30")).expiresAt).toBe("2026-12-26T00:30:00+05:30");
    expect(toLeaseRecord(lease("2026-12-26T00:30:00.123Z")).expiresAt).toBe("2026-12-26T00:30:00.123Z");
  });

  it("keeps a block usable until its UTC expiry, whatever the computer's time zone", async () => {
    const db = new OfflinePosDb("lease-expiry-test");
    await db.open();
    await saveLease(db, lease("2026-12-26T00:30:00"));
    expect(await remainingNumbers(db, "POS1", Date.parse("2026-12-26T00:29:00Z"))).toBe(2);
    expect(await remainingNumbers(db, "POS1", Date.parse("2026-12-26T00:31:00Z"))).toBe(0);
    // A block kept before this fix (no zone) is read the same way.
    await db.leases.update(1, { expiresAt: "2026-12-26T00:30:00" });
    expect(await remainingNumbers(db, "POS1", Date.parse("2026-12-26T00:29:00Z"))).toBe(2);
  });
});
