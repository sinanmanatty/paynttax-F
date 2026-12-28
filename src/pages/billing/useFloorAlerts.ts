import { useRef, useState } from "react";
import toast from "react-hot-toast";
import type { ActiveKot } from "../../components/POS/TableGridPicker";
import { useUiClickSound } from "../../hooks/useUiClickSound";
import { useVersionedPoll } from "../../hooks/useVersionedPoll";
import { getFloorState } from "../../services/creations/kotMasterService";
import { placeLabel } from "../../utils/kdsTickets";
import type { KitchenPrintState } from "../../utils/kitchenPrint";
import { soldOutIds } from "../../utils/soldOut";
import { billRequested } from "../../utils/tableFloor";

type FloorKot = ActiveKot & { table_name?: string | null };

/** Tables that ask for their bill now: id -> label. */
export function tablesWantingBill(kots: FloorKot[]): Map<number, string> {
  const byTable = new Map<number, FloorKot[]>();
  for (const k of kots) {
    if (k.table_id != null && k.billing_state !== "fully_billed") byTable.set(k.table_id, [...(byTable.get(k.table_id) ?? []), k]);
  }
  return new Map([...byTable].filter(([, rounds]) => billRequested(rounds)).map(([id, rounds]) => [id, placeLabel(rounds[0]) || `Table ${id}`]));
}

/** The cashier's ear on the floor: a table asking for its bill, sold-out dishes, and "something changed, load again".
 *  `print` is what became of the outlet's kitchen slips (null until the first answer). */
export function useFloorAlerts({ onSoldOut, onFloorChanged }: {
  onSoldOut: (ids: ReadonlySet<number>) => void;
  onFloorChanged: () => void;
}) {
  const { playNewOrder } = useUiClickSound();
  const asked = useRef<Map<number, string> | null>(null);
  const [print, setPrint] = useState<KitchenPrintState | null>(null);
  const { reload } = useVersionedPoll(getFloorState, (state) => {
    setPrint(state.print ?? null);
    onSoldOut(soldOutIds(state.sold_out));
    const now = tablesWantingBill(state.data ?? []);
    // Also those already waiting when the screen opens: nobody else tells the cashier.
    const fresh = [...now].filter(([id]) => !asked.current?.has(id)).map(([, label]) => label);
    if (fresh.length > 0) {
      toast(`Bill requested: ${fresh.join(", ")}`, { icon: "🧾", duration: 15000 });
      playNewOrder();
    }
    if (asked.current !== null) onFloorChanged(); // the first answer comes with the screen's own first load
    asked.current = now;
  });
  return { print, reloadFloor: reload };
}
