// Refire: a dish cooked again at the restaurant's cost. The guest pays nothing for it, the KOT and the bill stay as
// they are, and the server takes the plate out of stock and books its cost to Wastage & Spoilage.
import { CHANGED_AFTER_LOST_ANSWER, NO_ANSWER, SEND_TIMEOUT_MS, sendOnce } from "../pages/waiter/waiterSend";
import type { ReadyKot } from "./kotReady";

export const REFIRE_REASONS = [
  { code: "burnt", label: "Burnt" },
  { code: "dropped", label: "Dropped" },
  { code: "wrong_item", label: "Wrong item" },
  { code: "quality", label: "Quality issue" },
] as const;
export type RefireReason = (typeof REFIRE_REASONS)[number]["code"];

export type KotRefire = {
  id: number;
  refire_no: string;
  kot_id: number;
  kot_no: string;
  item_id: number;
  product_name: string;
  qty: number;
  unit: string;
  specification: string | null;
  kitchen_id: number | null;
  reason_code: RefireReason;
  reason: string;
  note: string | null;
  status: "pending" | "completed" | "cancelled";
  approved_by: string | null;
  created_at: string;
  completed_at: string | null;
  cancelled_at: string | null;
  cancelled_by: string | null;
  cancel_reason: string | null;
  /** Only for managers; null for a dish that is not stock-tracked. */
  cost?: number | null;
  /** In the answer to a refire or its undo: its slip comes out of the kitchen printer (utils/kitchenPrint.ts). */
  direct_print_kitchen_ids?: number[];
};

export type RefireRequest = { qty: number; reason_code: RefireReason; note: string | null };

/**
 * One refire, however often the button is pressed: the key of an unanswered request is kept on this device until the
 * server answers, so the next press repeats that request instead of making a second plate.
 */
export async function refireOnce<T>(
  store: Pick<Storage, "getItem" | "setItem" | "removeItem">,
  itemId: number,
  request: RefireRequest,
  send: (body: Record<string, unknown>, timeout: number) => Promise<T>,
): Promise<T> {
  try {
    return await sendOnce(store, `kot_refire_${itemId}`, request, request, (body) => send(body, SEND_TIMEOUT_MS));
  } catch (error) {
    const message = (error as Error)?.message;
    if (message === NO_ANSWER) {
      throw new Error("No answer from the server. The dish may already be refired. Press Refire again: it will not be done twice.");
    }
    if (message === CHANGED_AFTER_LOST_ANSWER) {
      throw new Error("The last refire of this dish got no answer and may be done. Look at its refires, then press Refire again to add this one.");
    }
    throw error;
  }
}

/** Managers only, as the server checks: the company admin, or staff with the Admin role and KOT Masters. */
export function canRefire(role: string | null, staffRole: string | null, hasKotMasters: boolean): boolean {
  return hasKotMasters && (role === "admin" || (role === "user" && (staffRole === null || staffRole === "admin")));
}

/** The server refuses older tickets. */
export const REFIRE_HOURS = 24;
export const isRefirable = (kot: { is_cancelled?: boolean; kot_date?: string | null }, now = Date.now()): boolean =>
  !kot.is_cancelled && (!kot.kot_date || now - new Date(kot.kot_date).getTime() < REFIRE_HOURS * 3600000);

/** What an order screen shows on a dish: its replacement is still in the kitchen, or ready to be served. */
export function refireBadge(refires: KotRefire[] | undefined, itemId: number): { label: string; ready: boolean } | null {
  const mine = (refires ?? []).filter((r) => r.item_id === itemId && r.status !== "cancelled");
  if (mine.length === 0) return null;
  if (mine.some((r) => r.status === "pending")) return { label: "REFIRE COOKING", ready: false };
  return mine.some((r) => r.completed_at) ? { label: "REFIRE READY", ready: true } : { label: "REFIRED", ready: false };
}

const BILLED_READY_MS = 30 * 60 * 1000;

/**
 * A finished replacement is "food ready" for the waiter of the table, as its own entry next to the KOTs. A guest who
 * has already paid waits for it too; after half an hour the table may be somebody else's.
 */
export function withReadyRefires<K extends ReadyKot & { refires?: KotRefire[] }>(kots: K[], now = Date.now()): K[] {
  const extra = kots.flatMap((kot) => (kot.refires ?? [])
    .filter((r) => r.status === "completed" && r.completed_at
      && (kot.billing_state !== "fully_billed" || now - new Date(r.completed_at).getTime() < BILLED_READY_MS))
    .map((r) => ({
      ...kot, id: -r.id, billing_state: "not_billed", items: [{ line_status: "completed", kitchen_id: r.kitchen_id }],
    })));
  return extra.length > 0 ? [...kots, ...extra] : kots;
}
