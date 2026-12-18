// "Food ready" for the waiter screen: the kitchen has marked every kitchen line of a KOT Ready.
//
// Lines with no kitchen (direct-service items) start "completed" and never wait for a tap, so they do not
// count: a KOT made only of those is not "ready", it was never in the kitchen.

export type ReadyKot = {
  id: number;
  kot_no?: string;
  table_id: number | null;
  is_cancelled: boolean;
  merged_into_kot_id?: number | null;
  billing_state: "not_billed" | "partially_billed" | "fully_billed" | string;
  // Staff login that rang the order in; null for the owner account and for older KOTs.
  created_by_user_id?: number | null;
  items?: Array<{ line_status?: string | null; kitchen_id?: number | null }>;
};

export type ReadyViewer = {
  userId: number | null;
  staffRole: string | null;
};

export function isKotFoodReady(kot: ReadyKot): boolean {
  if (kot.is_cancelled || kot.merged_into_kot_id != null || kot.billing_state === "fully_billed") return false;
  const kitchenLines = (kot.items ?? []).filter(
    (item) => (item.line_status ?? "pending") !== "cancelled" && item.kitchen_id != null,
  );
  return kitchenLines.length > 0 && kitchenLines.every((item) => item.line_status === "completed");
}

/** Ready KOTs this viewer should hear about: a waiter only for the orders they rang in (older KOTs with no
 *  recorded waiter stay quiet); the owner, cashier and other roles see every table. */
export function readyKotsFor(kots: ReadyKot[], viewer: ReadyViewer): ReadyKot[] {
  return kots.filter((kot) => {
    if (kot.table_id == null || !isKotFoodReady(kot)) return false;
    if (viewer.staffRole === "waiter") {
      return viewer.userId != null && kot.created_by_user_id === viewer.userId;
    }
    return true;
  });
}

/** Ids in `current` that were not in `previous`. A null `previous` is the first load: nothing is "new". */
export function newlyReadyIds(previous: ReadonlySet<number> | null, current: readonly ReadyKot[]): number[] {
  if (previous === null) return [];
  return current.filter((kot) => !previous.has(kot.id)).map((kot) => kot.id);
}
