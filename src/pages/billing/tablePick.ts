import type { CartLine } from "../../store/posOrderStore";

/** What happens to the items on screen when the cashier taps a table card. Pure, so it can be tested without React. */
export type TablePickPlan =
  /** Same table, items still unsent: close the picker and change nothing. */
  | "stay"
  /** Free table: the order on screen moves to it with its items. */
  | "attach"
  /** Occupied table: load its running order and add the unsent items to it. */
  | "join"
  /** The items belong to another order: ask before clearing them. */
  | "ask"
  /** Nothing to lose: open the table (its running order, or an empty one). */
  | "open";

type PickInput = {
  /** Picker opened from the cart ("Pick a table", Dine In, Change), not from New Order. */
  forCurrentOrder: boolean;
  isDineIn: boolean;
  currentTableId: number | null;
  activeKotIds: number[];
  cart: Pick<CartLine, "sentToKot" | "isFeeLine">[];
  tableId: number | null;
  tableIsRunning: boolean;
};

export const unsentItemCount = (cart: PickInput["cart"]): number =>
  cart.filter((line) => !line.sentToKot && !line.isFeeLine).length;

export function planTablePick(input: PickInput): TablePickPlan {
  const { forCurrentOrder, isDineIn, currentTableId, activeKotIds, cart, tableId, tableIsRunning } = input;
  const unsent = unsentItemCount(cart);
  const nothingSent = activeKotIds.length === 0;

  if (tableId != null && tableId === currentTableId && (unsent > 0 || forCurrentOrder)) return "stay";

  // Items typed before a table was chosen are for the table being picked now, also through New Order.
  const pickIsForThisOrder = nothingSent && (forCurrentOrder || (isDineIn && currentTableId == null));
  if (tableId != null && pickIsForThisOrder && (unsent > 0 || forCurrentOrder)) {
    return tableIsRunning ? "join" : "attach";
  }
  return unsent > 0 ? "ask" : "open";
}

/** Unsent lines to carry onto a running order. Automatic packaging / delivery fees do not belong to a table. */
export function linesToCarry(cart: CartLine[]): CartLine[] {
  return cart
    .filter((line) => !line.sentToKot && !line.line_key.startsWith("fee::"))
    .map((line, idx) => ({ ...line, line_key: `carried::${idx}::${line.line_key}` }));
}
