import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { usePosOrderStore, type CartLine } from "../../store/posOrderStore";
import { buildHeldBody, holdBlockedReason as holdBlockedReasonFor, restoreHeld } from "../../utils/heldOrder";
import { deleteHeldOrder, getHeldOrder, listHeldOrders, saveHeldOrder, type HeldOrderRow } from "../../services/billing/posHeldOrderService";

type PosState = ReturnType<typeof usePosOrderStore.getState>;

export interface RestaurantHeldOrdersDeps {
  cart: PosState["cart"];
  orderMeta: PosState["orderMeta"];
  activeRole: PosState["activeRole"];
  /** Set while an unsent V2 draft owns server-side charges (Hold is not supported then). */
  holdBlockedReason: string | null | undefined;
  resetOrder: () => void;
  clearPosOrder: () => void;
  /** Called after an order was parked, so the screen drops its "last KOT" ticket. */
  onOrderParked: () => void;
}

/** Hold / resume / discard of parked orders. Moved verbatim out of RestaurantCafePOS.tsx. */
export function useRestaurantHeldOrders(deps: RestaurantHeldOrdersDeps) {
  const { cart, orderMeta, activeRole, holdBlockedReason: v2HoldBlockedReason, resetOrder, clearPosOrder, onOrderParked } = deps;
  // Held (parked) orders live on the server per company, so any till can bring them back from Active Orders.
  const [heldOrders, setHeldOrders] = useState<HeldOrderRow[]>([]);
  const loadHeldOrders = useCallback(async () => {
    try {
      setHeldOrders(await listHeldOrders());
    } catch {
      /* the list just stays as it was; Hold itself reports its own errors */
    }
  }, []);
  useEffect(() => {
    void loadHeldOrders();
  }, [loadHeldOrders]);

  const handleHold = useCallback(async () => {
    // POS-CHARGES-01: an unsent V2 draft owns server-side charges that a held copy
    // cannot keep. Block BEFORE any reset/discard; Hold/Recall for V2
    // drafts is intentionally not implemented.
    if (v2HoldBlockedReason) {
      toast.error(v2HoldBlockedReason);
      return;
    }
    const blocked = holdBlockedReasonFor(cart, orderMeta);
    if (blocked) {
      if (cart.length > 0) toast.error(blocked);
      return;
    }
    try {
      await saveHeldOrder(buildHeldBody(cart, orderMeta, activeRole));
    } catch (err: any) {
      // Nothing was saved: the order stays on screen so the cashier does not lose it.
      toast.error(err?.response?.data?.detail || "Could not hold the order. It is still on screen.");
      return;
    }
    toast.success("Order held. Find it under Active Orders.");
    resetOrder();
    onOrderParked();
    void loadHeldOrders();
  }, [cart, orderMeta, activeRole, resetOrder, v2HoldBlockedReason, loadHeldOrders]);

  const handleResumeHeld = useCallback(
    async (id: number) => {
      if (cart.length > 0 || orderMeta.activeKotIds.length > 0) {
        toast.error("Finish or hold the current order before opening a held one");
        return;
      }
      try {
        const held = await getHeldOrder(id);
        const saved = held.payload;
        clearPosOrder();
        usePosOrderStore.setState((state: any) => ({
          cart: saved.cart as CartLine[],
          orderMeta: restoreHeld(state.orderMeta, saved.orderMeta as any),
        }));
        await deleteHeldOrder(id).catch(() => undefined);
        toast.success("Held order restored");
      } catch (err: any) {
        toast.error(err?.response?.status === 404 ? "That held order is gone (resumed elsewhere or discarded)" : "Could not open the held order");
      }
      void loadHeldOrders();
    },
    [cart, orderMeta.activeKotIds, clearPosOrder, loadHeldOrders],
  );

  const handleDeleteHeld = useCallback(
    async (id: number) => {
      try {
        await deleteHeldOrder(id);
      } catch {
        toast.error("Could not discard the held order");
      }
      void loadHeldOrders();
    },
    [loadHeldOrders],
  );

  return { heldOrders, loadHeldOrders, handleHold, handleResumeHeld, handleDeleteHeld };
}
