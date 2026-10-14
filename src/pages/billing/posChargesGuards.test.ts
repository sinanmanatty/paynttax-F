import { describe, expect, it, vi } from "vitest";
import {
  createGuardedOrder,
  holdBlockedReason,
  settlementBlockedReason,
  StaleOrderError,
  V2_OWNERSHIP_UNRESOLVED,
  V2_SETTLEMENT_UNAVAILABLE,
} from "./posChargesGuards";

const base = { chargesV2: true, hasPosOrder: false, activeKotIds: [1], hasUnsentLines: false, kots: [{ id: 1 }], kotsLoaded: true };

describe("holdBlockedReason", () => {
  it("blocks only an unsent V2 draft", () => {
    expect(holdBlockedReason(true, { status: "draft" })).toBeTruthy();
    expect(holdBlockedReason(true, { status: "open" })).toBeUndefined();
    expect(holdBlockedReason(true, null)).toBeUndefined();
  });
  it("is inert when V2 is OFF", () => {
    expect(holdBlockedReason(false, { status: "draft" })).toBeUndefined();
  });
});

describe("settlementBlockedReason", () => {
  it("V2 OFF never blocks", () => {
    expect(settlementBlockedReason({ ...base, chargesV2: false, activeKotIds: [], kotsLoaded: false })).toBeUndefined();
  });
  it("allows confirmed pre-V2 KOTs", () => {
    expect(settlementBlockedReason(base)).toBeUndefined();
  });
  it("blocks while the KOT list is not loaded or a KOT is missing", () => {
    expect(settlementBlockedReason({ ...base, kotsLoaded: false })).toBe(V2_OWNERSHIP_UNRESOLVED);
    expect(settlementBlockedReason({ ...base, kots: [] })).toBe(V2_OWNERSHIP_UNRESOLVED);
  });
  it("blocks V2-linked KOTs, an attached order, unsent lines and fresh orders", () => {
    expect(settlementBlockedReason({ ...base, kots: [{ id: 1, pos_order_id: 9 }] })).toBe(V2_SETTLEMENT_UNAVAILABLE);
    expect(settlementBlockedReason({ ...base, hasPosOrder: true })).toBe(V2_SETTLEMENT_UNAVAILABLE);
    expect(settlementBlockedReason({ ...base, hasUnsentLines: true })).toBe(V2_SETTLEMENT_UNAVAILABLE);
    expect(settlementBlockedReason({ ...base, activeKotIds: [] })).toBe(V2_SETTLEMENT_UNAVAILABLE);
  });
  it("blocks if any one of several KOTs is V2 or unknown", () => {
    expect(settlementBlockedReason({ ...base, activeKotIds: [1, 2], kots: [{ id: 1 }, { id: 2, pos_order_id: 5 }] })).toBe(
      V2_SETTLEMENT_UNAVAILABLE,
    );
    expect(settlementBlockedReason({ ...base, activeKotIds: [1, 2], kots: [{ id: 1 }] })).toBe(V2_OWNERSHIP_UNRESOLVED);
  });
});

describe("createGuardedOrder (draft creation racing a reset)", () => {
  it("adopts the order when the screen is unchanged", async () => {
    const adopt = vi.fn();
    const o = await createGuardedOrder({
      create: async () => ({ id: 1, version: 1 }),
      isCurrent: () => true,
      adopt,
      discardStale: vi.fn(),
    });
    expect(o.id).toBe(1);
    expect(adopt).toHaveBeenCalledOnce();
  });
  it("does NOT adopt after a reset; discards the stale draft and rejects", async () => {
    let epoch = 0;
    const start = epoch;
    let resolveCreate!: (o: { id: number; version: number }) => void;
    const adopt = vi.fn();
    const discardStale = vi.fn().mockResolvedValue(undefined);
    const p = createGuardedOrder({
      create: () => new Promise((r) => (resolveCreate = r)),
      isCurrent: () => epoch === start,
      adopt,
      discardStale,
    });
    epoch += 1; // screen reset while createPosOrder is in flight
    resolveCreate({ id: 7, version: 1 });
    await expect(p).rejects.toBeInstanceOf(StaleOrderError);
    expect(adopt).not.toHaveBeenCalled();
    expect(discardStale).toHaveBeenCalledWith({ id: 7, version: 1 });
  });
});
