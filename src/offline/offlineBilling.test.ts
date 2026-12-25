// @vitest-environment node
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { OfflinePosDb } from "./offlineDb";
import { saveLease } from "./leaseStore";
import {
  DEFAULT_TERMINAL_ID,
  getTenantId,
  getTerminalId,
  setTerminalId,
  isNetworkFailure,
  offlineBlockReason,
  OutOfNumbersError,
  queueOfflineBill,
} from "./offlineBilling";
import { buildOfflineReceiptHtml, receiptTotals } from "./offlineReceipt";

const FAR = new Date(Date.now() + 6 * 3600_000).toISOString();
const lease = (id: number, nums: string[], expires = FAR) => ({
  id, terminal_id: "POS1", prefix: "POS1-", numbers: nums, expires_at: expires, status: "active" as const,
});
const store = (map: Record<string, string>) => ({ getItem: (k: string) => map[k] ?? null });

let db: OfflinePosDb;
let n = 0;
beforeEach(async () => {
  db = new OfflinePosDb(`billing-test-${++n}`);
  await db.open();
});

describe("terminal and tenant lookup", () => {
  it("uses the stored terminal id, uppercased", () => {
    expect(getTerminalId(store({ "paynttax.terminalId": "pos7" }))).toBe("POS7");
  });
  it("falls back to POS1 for missing or server-invalid ids", () => {
    expect(getTerminalId(store({}))).toBe(DEFAULT_TERMINAL_ID);
    expect(getTerminalId(store({ "paynttax.terminalId": "POS-1" }))).toBe(DEFAULT_TERMINAL_ID);
  });
  it("validates and stores new terminal ids", () => {
    const memory: Record<string, string> = {};
    const mockStorage = {
      getItem: (k: string) => memory[k] ?? null,
      setItem: (k: string, v: string) => { memory[k] = v; },
    };
    expect(setTerminalId("till2", mockStorage)).toBe(true);
    expect(memory["paynttax.terminalId"]).toBe("TILL2");
    expect(getTerminalId(mockStorage)).toBe("TILL2");

    // Invalid formats rejected
    expect(setTerminalId("POS-1", mockStorage)).toBe(false);
    expect(setTerminalId("THIS_IS_TOO_LONG_IDENTIFIER", mockStorage)).toBe(false);
    expect(setTerminalId("", mockStorage)).toBe(false);
  });
  it("tenant is admin id, or admin_id for staff", () => {
    expect(getTenantId(store({ user: JSON.stringify({ id: 5 }) }))).toBe(5);
    expect(getTenantId(store({ user: JSON.stringify({ id: 9, admin_id: 5 }) }))).toBe(5);
    expect(getTenantId(store({}))).toBeNull();
    expect(getTenantId(store({ user: "not json" }))).toBeNull();
  });
});

describe("queueOfflineBill", () => {
  it("takes the next number, stores the bill pending with its key", async () => {
    await saveLease(db, lease(1, ["POS1-0001", "POS1-0002"]));
    const r = await queueOfflineBill(db, { terminalId: "POS1", clientMutationId: "k1", payload: { items: [] } });
    expect(r).toEqual({ invoiceNo: "POS1-0001", clientMutationId: "k1", duplicate: false });
    const bill = await db.outbox_bills.get("k1");
    expect(bill?.status).toBe("pending");
    expect(bill?.payload).toMatchObject({ invoice_no: "POS1-0001", terminal_id: "POS1", idempotency_key: "k1" });
  });

  it("saving the same bill twice does not burn a second number", async () => {
    await saveLease(db, lease(1, ["POS1-0001", "POS1-0002"]));
    await queueOfflineBill(db, { terminalId: "POS1", clientMutationId: "k1", payload: {} });
    const again = await queueOfflineBill(db, { terminalId: "POS1", clientMutationId: "k1", payload: {} });
    expect(again).toMatchObject({ invoiceNo: "POS1-0001", duplicate: true });
    const next = await queueOfflineBill(db, { terminalId: "POS1", clientMutationId: "k2", payload: {} });
    expect(next.invoiceNo).toBe("POS1-0002");
  });

  it("concurrent bills get distinct numbers", async () => {
    await saveLease(db, lease(1, Array.from({ length: 20 }, (_, i) => `POS1-${String(i + 1).padStart(4, "0")}`)));
    const out = await Promise.all(
      Array.from({ length: 20 }, (_, i) => queueOfflineBill(db, { terminalId: "POS1", clientMutationId: `c${i}`, payload: {} })),
    );
    expect(new Set(out.map((o) => o.invoiceNo)).size).toBe(20);
    expect(await db.outbox_bills.count()).toBe(20);
  });

  it("throws OutOfNumbersError and queues nothing when no block is usable", async () => {
    await expect(queueOfflineBill(db, { terminalId: "POS1", clientMutationId: "k1", payload: {} })).rejects.toBeInstanceOf(OutOfNumbersError);
    expect(await db.outbox_bills.count()).toBe(0);
  });

  it("ignores an expired block", async () => {
    await saveLease(db, lease(1, ["POS1-0001"], new Date(Date.now() - 1000).toISOString()));
    await expect(queueOfflineBill(db, { terminalId: "POS1", clientMutationId: "k1", payload: {} })).rejects.toBeInstanceOf(OutOfNumbersError);
  });

  it("a failed bill write rolls the number back", async () => {
    await saveLease(db, lease(1, ["POS1-0001"]));
    const orig = db.outbox_bills.add.bind(db.outbox_bills);
    db.outbox_bills.add = (() => Promise.reject(new Error("disk full"))) as unknown as typeof db.outbox_bills.add;
    await expect(queueOfflineBill(db, { terminalId: "POS1", clientMutationId: "k1", payload: {} })).rejects.toThrow("disk full");
    db.outbox_bills.add = orig;
    const r = await queueOfflineBill(db, { terminalId: "POS1", clientMutationId: "k2", payload: {} });
    expect(r.invoiceNo).toBe("POS1-0001");
  });
});

describe("offline eligibility", () => {
  it("takes every tender but credit, and no KOT bill", () => {
    expect(offlineBlockReason({ hasKotContext: false, modes: ["Cash"] })).toBeNull();
    expect(offlineBlockReason({ hasKotContext: false, modes: ["UPI"] })).toBeNull();
    expect(offlineBlockReason({ hasKotContext: false, modes: ["Cash", "CARD"] })).toBeNull();
    expect(offlineBlockReason({ hasKotContext: true, modes: ["Cash"] })).toMatch(/KOT/);
    expect(offlineBlockReason({ hasKotContext: false, modes: ["Credit"] })).toMatch(/Credit sales need a connection/);
    expect(offlineBlockReason({ hasKotContext: false, modes: ["Cash", "credit"] })).toMatch(/Credit/);
  });
  it("network failure means no HTTP response", () => {
    expect(isNetworkFailure({ code: "ERR_NETWORK" })).toBe(true);
    expect(isNetworkFailure({ request: {} })).toBe(true);
    expect(isNetworkFailure({ response: { status: 400 } })).toBe(false);
    expect(isNetworkFailure(null)).toBe(false);
  });
});

describe("offline receipt", () => {
  const input = {
    companyName: "Shop", invoiceNo: "POS1-0001", invoiceDate: "2026-11-20",
    items: [{ product_name: "Tea", qty: 2, rate: 50, tax_pct: 10 }, { product_name: "Cake", qty: 1, rate: 100, discount_pct: 10 }],
    discountAmount: 5, adjustmentAmount: 0.5, paymentMethod: "CASH",
  };
  it("totals: exclusive tax, line discount, invoice discount, round-off", () => {
    const t = receiptTotals(input);
    expect(t.subtotal).toBeCloseTo(190);
    expect(t.tax).toBeCloseTo(10);
    expect(t.total).toBeCloseTo(195.5);
  });
  it("prints invoice number, items and total", () => {
    const r = buildOfflineReceiptHtml(input);
    expect(r).toContain("POS1-0001");
    expect(r).toContain("Tea");
    expect(r).toContain("195.50");
    expect(r).toContain("OFFLINE BILL");
  });
});
