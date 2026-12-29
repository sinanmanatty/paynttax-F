// @vitest-environment node
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { OfflinePosDb, type OutboxBill } from "./offlineDb";
import { conflictCount, listConflicts, syncOutbox, type SyncPost } from "./offlineSyncRunner";

let db: OfflinePosDb;
let n = 0;
beforeEach(async () => {
  db = new OfflinePosDb(`sync-test-${++n}`);
  await db.open();
});

const bill = (i: number, over: Partial<OutboxBill> = {}): OutboxBill => ({
  clientMutationId: `k${i}`, invoiceNo: `POS1-000${i}`, payload: { n: i, idempotency_key: `k${i}` },
  createdAt: `2026-11-20T10:0${i}:00.000Z`, status: "pending", attempts: 0, ...over,
});
const ok = (id: number, no: string) => ({ status: 200, data: { success: true, status: "posted", data: { id, invoice_no: no } } });
const httpError = (status: number, detail: unknown) => Object.assign(new Error("x"), { response: { status, data: { detail } } });
const statusOf = async (k: string) => (await db.outbox_bills.get(k))!;

describe("syncOutbox", () => {
  it("posts oldest first and marks bills synced with the server invoice", async () => {
    await db.outbox_bills.bulkAdd([bill(3), bill(1), bill(2)]);
    const seen: number[] = [];
    const post: SyncPost = async (p: any) => { seen.push(p.n); return ok(100 + p.n, `POS1-000${p.n}`); };
    const s = await syncOutbox(db, post, () => new Date("2026-11-20T12:00:00Z"));
    expect(seen).toEqual([1, 2, 3]);
    expect(s).toEqual({ synced: 3, conflicts: 0, stopped: false, remaining: 0 });
    expect(await statusOf("k2")).toMatchObject({ status: "synced", serverInvoiceId: 102, serverInvoiceNo: "POS1-0002", attempts: 1, syncedAt: "2026-11-20T12:00:00.000Z" });
  });

  it("sends exactly the stored payload", async () => {
    await db.outbox_bills.add(bill(1));
    let sent: unknown;
    await syncOutbox(db, async (p) => { sent = p; return ok(1, "POS1-0001"); });
    expect(sent).toEqual({ n: 1, idempotency_key: "k1" });
  });

  it("keeps the server number when the bill had already been posted online", async () => {
    await db.outbox_bills.add(bill(1));
    await syncOutbox(db, async () => ({ status: 200, data: { status: "duplicate", data: { id: 7, invoice_no: "INV-0042" } } }));
    expect(await statusOf("k1")).toMatchObject({ status: "synced", serverInvoiceNo: "INV-0042" });
  });

  it("409 marks a conflict with its code and the run continues", async () => {
    await db.outbox_bills.bulkAdd([bill(1), bill(2)]);
    const post: SyncPost = async (p: any) => {
      if (p.n === 1) throw httpError(409, { code: "NUMBER_VOIDED", message: "Number POS1-0001 was voided" });
      return ok(2, "POS1-0002");
    };
    const s = await syncOutbox(db, post);
    expect(s).toMatchObject({ synced: 1, conflicts: 1, stopped: false, remaining: 0 });
    expect(await statusOf("k1")).toMatchObject({ status: "conflict", errorCode: "NUMBER_VOIDED", lastError: "Number POS1-0001 was voided" });
    expect(await conflictCount(db)).toBe(1);
  });

  it("other 4xx (e.g. insufficient batch) is a conflict, with the server message", async () => {
    await db.outbox_bills.add(bill(1));
    await syncOutbox(db, async () => { throw httpError(400, "Batch required for Milk"); });
    expect(await statusOf("k1")).toMatchObject({ status: "conflict", errorCode: "HTTP_400", lastError: "Batch required for Milk" });
  });

  it("validation errors (422 list) are summarised", async () => {
    await db.outbox_bills.add(bill(1));
    await syncOutbox(db, async () => { throw httpError(422, [{ msg: "field required" }]); });
    expect(await statusOf("k1")).toMatchObject({ status: "conflict", errorCode: "HTTP_422", lastError: "field required" });
  });

  it.each([
    ["network error", () => new Error("Network Error")],
    ["500", () => httpError(500, "boom")],
    ["503", () => httpError(503, "down")],
    ["429", () => httpError(429, "slow")],
    ["401 expired login", () => httpError(401, "expired")],
  ])("%s stops the run, leaves the bill and later bills pending", async (_n, make) => {
    await db.outbox_bills.bulkAdd([bill(1), bill(2)]);
    let calls = 0;
    const s = await syncOutbox(db, async () => { calls++; throw make(); });
    expect(calls).toBe(1);
    expect(s).toEqual({ synced: 0, conflicts: 0, stopped: true, remaining: 2 });
    expect((await statusOf("k1")).status).toBe("pending");
    expect((await statusOf("k1")).attempts).toBe(1);
    expect((await statusOf("k2")).attempts).toBe(0);
  });

  it("a stopped run resumes later from the same bill", async () => {
    await db.outbox_bills.bulkAdd([bill(1), bill(2)]);
    await syncOutbox(db, async () => { throw new Error("Network Error"); });
    const s = await syncOutbox(db, async (p: any) => ok(p.n, `POS1-000${p.n}`));
    expect(s).toMatchObject({ synced: 2, remaining: 0 });
  });

  it("ignores synced and conflict bills", async () => {
    await db.outbox_bills.bulkAdd([bill(1, { status: "synced" }), bill(2, { status: "conflict" }), bill(3)]);
    let calls = 0;
    await syncOutbox(db, async () => { calls++; return ok(3, "POS1-0003"); });
    expect(calls).toBe(1);
  });

  it("concurrent runs share one drain: each bill is posted once", async () => {
    await db.outbox_bills.bulkAdd([bill(1), bill(2), bill(3)]);
    let calls = 0;
    const post: SyncPost = async (p: any) => { calls++; await new Promise((r) => setTimeout(r, 5)); return ok(p.n, `POS1-000${p.n}`); };
    const [a, b] = await Promise.all([syncOutbox(db, post), syncOutbox(db, post)]);
    expect(calls).toBe(3);
    expect(a).toBe(b);
  });

  it("listConflicts returns conflicts oldest first", async () => {
    await db.outbox_bills.bulkAdd([bill(2, { status: "conflict" }), bill(1, { status: "conflict" }), bill(3)]);
    expect((await listConflicts(db)).map((b) => b.invoiceNo)).toEqual(["POS1-0001", "POS1-0002"]);
  });

  it("empty outbox is a no-op", async () => {
    expect(await syncOutbox(db, async () => { throw new Error("never"); })).toEqual({ synced: 0, conflicts: 0, stopped: false, remaining: 0 });
  });

  it("stops a bill the server already has under another tender, for a person to check", async () => {
    await db.outbox_bills.bulkAdd([
      bill(1, { payload: { n: 1, payment_method: "CASH" } }),
      bill(2, { payload: { n: 2, payment_method: "cash" } }),
    ]);
    const duplicate = (method: string) => ({ status: 200, data: { success: true, status: "duplicate", number_matches: true,
      data: { id: 77, invoice_no: "INV-0077", payment_method: method } } });
    const answers = [duplicate("CREDIT"), duplicate("CASH")];
    const s = await syncOutbox(db, async () => answers.shift()!);
    expect(s).toEqual({ synced: 1, conflicts: 1, stopped: false, remaining: 0 });
    const first = await statusOf("k1");
    expect(first).toMatchObject({ status: "conflict", errorCode: "PAID_DIFFERENTLY", serverInvoiceNo: "INV-0077" });
    expect(first.lastError).toBe("Already saved as INV-0077, paid by CREDIT. This receipt says CASH. "
      + "Check that invoice and the cash drawer.");
    expect(await statusOf("k2")).toMatchObject({ status: "synced", serverInvoiceNo: "INV-0077" });
  });
});
