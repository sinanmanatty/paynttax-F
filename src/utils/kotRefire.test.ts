import { beforeEach, describe, expect, it, vi } from "vitest";
import { canRefire, isRefirable, refireBadge, refireOnce, withReadyRefires, type KotRefire } from "./kotRefire";
import { readyKotsFor, type ReadyKot } from "./kotReady";

const request = { qty: 1, reason_code: "burnt" as const, note: null };
const refire = (over: Partial<KotRefire> = {}): KotRefire => ({
  id: 5, refire_no: "RF-0005", kot_id: 1, kot_no: "KOT-1", item_id: 11, product_name: "Tikka", qty: 1, unit: "Nos",
  specification: null, kitchen_id: 7, reason_code: "burnt", reason: "Burnt", note: null, status: "pending",
  approved_by: "Asha", created_at: "2026-12-24T06:00:00Z", completed_at: null, cancelled_at: null, cancelled_by: null,
  cancel_reason: null, ...over,
});

describe("refireOnce", () => {
  beforeEach(() => localStorage.clear());

  it("repeats a request whose answer was lost under the same key, so no second plate is made", async () => {
    const keys: unknown[] = [];
    const send = vi.fn(async (body: Record<string, unknown>) => {
      keys.push(body.idempotency_key);
      if (keys.length === 1) throw new Error("Network Error");
      return "saved";
    });
    await expect(refireOnce(localStorage, 11, request, send)).rejects.toThrow(/may already be refired.*not be done twice/);
    await expect(refireOnce(localStorage, 11, request, send)).resolves.toBe("saved");
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
  });

  it("uses a new key after an answer: the same dish can burn twice", async () => {
    const send = vi.fn(async (body: Record<string, unknown>) => body.idempotency_key);
    const first = await refireOnce(localStorage, 11, request, send);
    expect(await refireOnce(localStorage, 11, request, send)).not.toBe(first);
  });

  it("warns once when a different refire follows a lost answer", async () => {
    const send = vi.fn().mockRejectedValueOnce(new Error("Network Error")).mockResolvedValue("saved");
    await expect(refireOnce(localStorage, 11, request, send)).rejects.toThrow();
    const other = { ...request, reason_code: "dropped" as const };
    await expect(refireOnce(localStorage, 11, other, send)).rejects.toThrow(/Look at its refires/);
    expect(send).toHaveBeenCalledTimes(1);
    await expect(refireOnce(localStorage, 11, other, send)).resolves.toBe("saved");
  });

  it("passes on what the server refused and forgets the key", async () => {
    const refused = Object.assign(new Error("409"), { response: { status: 409, data: { detail: "KOT is cancelled" } } });
    await expect(refireOnce(localStorage, 11, request, vi.fn().mockRejectedValue(refused))).rejects.toBe(refused);
    expect(localStorage.length).toBe(0);
  });
});

describe("who may refire what", () => {
  it.each([
    ["admin", null, true, true], ["user", "admin", true, true], ["user", null, true, true], ["user", "admin", false, false],
    ["user", "cashier", true, false], ["user", "waiter", true, false], ["user", "kitchen_staff", true, false], [null, null, true, false],
  ])("role %s, staff role %s, KOT Masters %s: %s", (role, staff, masters, allowed) => {
    expect(canRefire(role, staff, masters)).toBe(allowed);
  });

  it("refuses cancelled and day-old tickets", () => {
    const now = Date.parse("2026-12-24T12:00:00Z");
    expect(isRefirable({ kot_date: "2026-12-24T09:00:00Z" }, now)).toBe(true);
    expect(isRefirable({ kot_date: "2026-12-23T09:00:00Z" }, now)).toBe(false);
    expect(isRefirable({ kot_date: "2026-12-24T09:00:00Z", is_cancelled: true }, now)).toBe(false);
  });
});

describe("refireBadge", () => {
  it("shows cooking, ready, printed and nothing for an undone one", () => {
    const done = refire({ id: 6, status: "completed", completed_at: "2026-12-24T06:10:00Z" });
    expect(refireBadge([refire(), done], 11)).toEqual({ label: "REFIRE COOKING", ready: false });
    expect(refireBadge([done], 11)).toEqual({ label: "REFIRE READY", ready: true });
    expect(refireBadge([refire({ status: "completed" })], 11)).toEqual({ label: "REFIRED", ready: false });
    expect(refireBadge([refire({ status: "cancelled" })], 11)).toBeNull();
    expect(refireBadge([refire()], 12)).toBeNull();
    expect(refireBadge(undefined, 11)).toBeNull();
  });
});

describe("withReadyRefires", () => {
  const now = Date.parse("2026-12-24T06:20:00Z");
  const done = refire({ status: "completed", completed_at: "2026-12-24T06:10:00Z" });
  const kot = (over: object = {}) => ({
    id: 1, table_id: 4, is_cancelled: false, billing_state: "not_billed", created_by_user_id: 9,
    items: [{ line_status: "pending", kitchen_id: 7 }], refires: [done], ...over,
  }) as ReadyKot & { refires: KotRefire[] };
  const ready = (kots: ReturnType<typeof kot>[], at = now) =>
    readyKotsFor(withReadyRefires(kots, at), { userId: 9, staffRole: "waiter" }).map((k) => k.id);

  it("tells the waiter about the finished replacement while the rest of the order still cooks", () => {
    expect(ready([kot()])).toEqual([-5]);
    expect(ready([kot({ refires: [refire()] })])).toEqual([]);
    expect(ready([kot({ created_by_user_id: 8 })])).toEqual([]);
  });

  it("also when the guest already paid, but not for the next guest of the table", () => {
    expect(ready([kot({ billing_state: "fully_billed" })])).toEqual([-5]);
    expect(ready([kot({ billing_state: "fully_billed" })], now + 60 * 60 * 1000)).toEqual([]);
  });
});
