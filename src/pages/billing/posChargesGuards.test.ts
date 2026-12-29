import { describe, expect, it, vi } from "vitest";
import {
  createGuardedOrder,
  createResponseGate,
  holdBlockedReason,
  sentOrderLink,
  settlementBlockedReason,
  StaleOrderError,
  V2_OWNERSHIP_UNRESOLVED,
  V2_SETTLEMENT_UNAVAILABLE,
  withKnownKot,
} from "./posChargesGuards";

const base = { chargesV2: true, hasPosOrder: false, activeKotIds: [1], hasUnsentLines: false, kots: [{ id: 1 }], kotsLoaded: true };

describe("holdBlockedReason", () => {
  it("blocks only an unsent V2 draft", () => {
    expect(holdBlockedReason(true, { status: "draft" })).toBeTruthy();
    expect(holdBlockedReason(true, { status: "open" })).toBeUndefined();
    expect(holdBlockedReason(true, null)).toBeUndefined();
  });
  it("does not block a draft with no active charge", () => {
    expect(holdBlockedReason(true, { status: "draft", charges: [] })).toBeUndefined();
    expect(holdBlockedReason(true, { status: "draft", charges: [{ status: "voided" }] })).toBeUndefined();
    expect(holdBlockedReason(true, { status: "draft", charges: [{ status: "active" }] })).toBeTruthy();
  });
  it("lets automatic charges go that nobody touched: the resumed order gets them again", () => {
    const held = (...charges: { status: string; source: string; edited?: boolean; removed?: boolean }[]) => !holdBlockedReason(true, { status: "draft", charges });
    expect(held({ status: "active", source: "auto" }, { status: "voided", source: "manual", removed: true })).toBe(true);
    expect(held({ status: "voided", source: "auto" })).toBe(true);                       // the order changed its mode
    expect(held({ status: "active", source: "auto", edited: true })).toBe(false);
    expect(held({ status: "voided", source: "auto", removed: true })).toBe(false);
    expect(held({ status: "active", source: "auto" }, { status: "active", source: "manual" })).toBe(false);
  });
  it("is inert when V2 is OFF", () => {
    expect(holdBlockedReason(false, { status: "draft" })).toBeUndefined();
  });
});

describe("createResponseGate", () => {
  it("drops a response requested before a local change, keeps the one requested after", () => {
    const gate = createResponseGate();
    const before = gate.start();
    gate.barrier();
    const after = gate.start();
    expect(before()).toBe(false);
    expect(after()).toBe(true);
  });
  it("drops an older response that arrives after a newer one", () => {
    const gate = createResponseGate();
    const older = gate.start();
    const newer = gate.start();
    expect(newer()).toBe(true);
    expect(older()).toBe(false);
  });
  it("still applies a slow response when nothing newer has landed", () => {
    const gate = createResponseGate();
    const slow = gate.start();
    gate.start();
    expect(slow()).toBe(true);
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

describe("settlementBlockedReason (v2SettlementSupported)", () => {
  it("allows V2-linked KOTs and attached order when supported", () => {
    expect(
      settlementBlockedReason({
        ...base,
        v2SettlementSupported: true,
        hasPosOrder: true,
        kots: [{ id: 1, pos_order_id: 9 }],
      }),
    ).toBeUndefined();
  });

  it("allows fresh order / cafe pay-first when supported", () => {
    expect(
      settlementBlockedReason({
        ...base,
        v2SettlementSupported: true,
        activeKotIds: [],
        hasUnsentLines: true,
      }),
    ).toBeUndefined();
  });

  it("still blocks when KOT list is not loaded or KOT is missing", () => {
    expect(
      settlementBlockedReason({
        ...base,
        v2SettlementSupported: true,
        kotsLoaded: false,
      }),
    ).toBe(V2_OWNERSHIP_UNRESOLVED);

    expect(
      settlementBlockedReason({
        ...base,
        v2SettlementSupported: true,
        kots: [],
      }),
    ).toBe(V2_OWNERSHIP_UNRESOLVED);
  });
});

describe("withKnownKot (no transient ownership block right after Send to KOT)", () => {
  it("a just-created KOT missing from the polled list clears the unresolved block once added", () => {
    const polled = [{ id: 1, pos_order_id: 9 }];
    const args = { ...base, v2SettlementSupported: true, activeKotIds: [1, 2], kots: polled };
    expect(settlementBlockedReason(args)).toBe(V2_OWNERSHIP_UNRESOLVED);
    const merged = withKnownKot(polled, { id: 2, pos_order_id: 9 });
    expect(settlementBlockedReason({ ...args, kots: merged })).toBeUndefined();
  });

  it("does not add a duplicate or mutate the original list, and keeps the guard for unknown KOTs", () => {
    const polled: { id: number; pos_order_id?: number }[] = [{ id: 1, pos_order_id: 9 }];
    expect(withKnownKot(polled, { id: 1, pos_order_id: 9 })).toBe(polled);
    expect(withKnownKot(polled, null)).toBe(polled);
    expect(withKnownKot(polled, { id: 3 })).toHaveLength(2);
    expect(polled).toHaveLength(1);
    expect(
      settlementBlockedReason({ ...base, v2SettlementSupported: true, activeKotIds: [1, 7], kots: withKnownKot(polled, { id: 3 }) }),
    ).toBe(V2_OWNERSHIP_UNRESOLVED);
  });
});

describe("sentOrderLink", () => {
  it("uses the order the sent KOTs already have", () => {
    expect(sentOrderLink([1, 2], [{ id: 1, pos_order_id: null }, { id: 2, pos_order_id: 7 }])).toEqual({ kind: "linked", orderId: 7 });
  });
  it("tells an unsent order, an old ticket and a list still loading apart", () => {
    expect(sentOrderLink([], []).kind).toBe("none");
    expect(sentOrderLink([1], [{ id: 1, pos_order_id: null }]).kind).toBe("unlinked");
    expect(sentOrderLink([1, 2], [{ id: 1 }]).kind).toBe("unknown");
  });
});
