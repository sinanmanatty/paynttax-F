// POS-CHARGES-01 Batch A -- pure guards for the Restaurant/Cafe POS screen.
// Kept free of React so the rules are unit-testable on their own.

export const V2_SETTLEMENT_UNAVAILABLE =
  "V2 settlement (order-level charges) is not available until Batch B. Send to KOT still works; KOTs and charges stay saved on this order.";

export const V2_OWNERSHIP_UNRESOLVED =
  "Checking whether this order uses order-level charges. Save/Print stay disabled until that is confirmed; reload the active orders if this persists.";

export const V2_HOLD_UNAVAILABLE =
  "Hold is not available for an unsent order using order-level charges: holding would lose its charges. Send it to the kitchen first, or Discard it.";

export type KotLink = { id: number; pos_order_id?: number | null };

// Hold only saves cart + orderMeta locally, so an unsent V2 draft (which owns
// server-side charges) cannot be held without losing them. Hold/Recall for
// V2 drafts is deliberately NOT implemented.
export function holdBlockedReason(
  chargesV2: boolean,
  order: { status: string; charges?: { status: string }[] } | null | undefined,
) {
  if (!chargesV2 || order?.status !== "draft") return undefined;
  // A draft whose charges were all removed has nothing to lose (unknown charges stay blocked).
  if (order.charges && !order.charges.some((c) => c.status === "active")) return undefined;
  return V2_HOLD_UNAVAILABLE;
}

// Legacy settlement stays available only for an order whose every sent KOT is
// CONFIRMED to be pre-V2 (present in the loaded KOT list, pos_order_id empty).
// A KOT that is missing from the list, or the list not being loaded yet, is
// "ownership unresolved" and blocks Save/Print. The backend 409 stays the
// hard guard either way.
// When v2SettlementSupported is true, V2 settlement (/pos-orders/{id}/settle)
// is available and allowed.
export function settlementBlockedReason(args: {
  chargesV2: boolean;
  hasPosOrder: boolean;
  activeKotIds: number[];
  hasUnsentLines: boolean;
  kots: KotLink[];
  kotsLoaded: boolean;
  v2SettlementSupported?: boolean;
}): string | undefined {
  const { chargesV2, hasPosOrder, activeKotIds, hasUnsentLines, kots, kotsLoaded, v2SettlementSupported = false } = args;
  if (!chargesV2) return undefined;
  if (v2SettlementSupported) {
    if (activeKotIds.length > 0 && !kotsLoaded) return V2_OWNERSHIP_UNRESOLVED;
    for (const id of activeKotIds) {
      const k = kots.find((x) => x.id === id);
      if (!k) return V2_OWNERSHIP_UNRESOLVED;
    }
    return undefined;
  }
  if (hasPosOrder || activeKotIds.length === 0 || hasUnsentLines) return V2_SETTLEMENT_UNAVAILABLE;
  if (!kotsLoaded) return V2_OWNERSHIP_UNRESOLVED;
  for (const id of activeKotIds) {
    const k = kots.find((x) => x.id === id);
    if (!k) return V2_OWNERSHIP_UNRESOLVED;
    if (k.pos_order_id) return V2_SETTLEMENT_UNAVAILABLE;
  }
  return undefined;
}

/** Which order-level charges order the sent KOTs on screen belong to. "none": nothing sent yet. "unlinked": tickets from
 *  before order-level charges, billed without one. "unknown": the KOT list has not caught up. */
export function sentOrderLink(
  activeKotIds: number[],
  kots: KotLink[],
): { kind: "none" | "unlinked" | "unknown" } | { kind: "linked"; orderId: number } {
  if (activeKotIds.length === 0) return { kind: "none" };
  const sent = activeKotIds.map((id) => kots.find((k) => k.id === id));
  const linked = sent.find((k) => k?.pos_order_id);
  if (linked?.pos_order_id) return { kind: "linked", orderId: linked.pos_order_id };
  return { kind: sent.every(Boolean) ? "unlinked" : "unknown" };
}

// A KOT this screen has just created is known to belong to the open order
// (the create response carries its pos_order_id), so it can join the loaded
// KOT list immediately instead of leaving Save/Print blocked as "ownership
// unresolved" until the next poll. Never mutates the list; an id already
// present keeps the server copy.
export function withKnownKot<T extends { id: number }>(list: T[], kot: T | null | undefined): T[] {
  if (!kot || kot.id == null) return list;
  return list.some((k) => k.id === kot.id) ? list : [...list, kot];
}

// Drops list responses that are out of date: older than one already applied, or requested before a local change
// (barrier). Without it, a poll that started before a KOT was sent replaces the list and loses the new KOT.
// A slow request is still applied when nothing newer has landed, so polling cannot starve.
export function createResponseGate() {
  let issued = 0;
  let floor = 0;
  return {
    start() {
      const mine = ++issued;
      return () => {
        if (mine <= floor) return false;
        floor = mine;
        return true;
      };
    },
    barrier() {
      floor = issued;
    },
  };
}

type V2ChargeAmount = {
  amount: string;
  status: string;
  billed?: boolean;
  tax_exempt?: boolean;
  tax_rate?: string | null;
  tax_inclusive?: boolean | null;
};

// Unbilled charges as exclusive-mode preview lines. An inclusive tax is taken out of the amount, so the cart
// total matches the bill the server creates.
export function v2ChargeLines(charges: V2ChargeAmount[]) {
  return charges
    .filter((c) => c.status === "active" && !c.billed)
    .map((c) => {
      const amount = parseFloat(c.amount) || 0;
      const tax_pct = c.tax_exempt ? 0 : parseFloat(c.tax_rate || "0") || 0;
      return { qty: 1, rate: c.tax_inclusive ? amount / (1 + tax_pct / 100) : amount, discount_pct: 0, tax_pct };
    });
}

export class StaleOrderError extends Error {
  constructor() {
    super("The order was cleared while it was being created");
    this.name = "StaleOrderError";
  }
}

// Creates a V2 order and adopts it into screen state ONLY if the screen was
// not reset/replaced meanwhile. A stale result is discarded server-side and
// reported with StaleOrderError instead of resurrecting it on a cleared screen.
export async function createGuardedOrder<T extends { id: number; version: number }>(opts: {
  create: () => Promise<T>;
  isCurrent: () => boolean;
  adopt: (o: T) => void;
  discardStale: (o: T) => Promise<unknown>;
}): Promise<T> {
  const o = await opts.create();
  if (!opts.isCurrent()) {
    await opts.discardStale(o);
    throw new StaleOrderError();
  }
  opts.adopt(o);
  return o;
}
