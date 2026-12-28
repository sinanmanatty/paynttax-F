import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { usePosOrderStore } from "../../store/posOrderStore";
import { getTableTransferCapability, TRANSFER_DISABLED, type TransferCapability } from "../../services/billing/tableTransferService";

type PosState = ReturnType<typeof usePosOrderStore.getState>;

export interface TableTransferDeps {
  activeRole: PosState["activeRole"];
  cart: PosState["cart"];
  activeKotIds: number[];
  discardDraftIfAny: () => Promise<boolean>;
  resetOrder: () => void;
  clearLastKot: () => void;
  loadTodayKots: () => unknown;
}

/** Multi-KOT table transfer: offered ONLY when the backend capability probe says the branch-table feature is
 *  on and this user may move tables (KOT_TABLE_TRANSFER). Fails closed (disabled) on any error; no frontend env flag is consulted.
 *  Moved verbatim out of RestaurantCafePOS.tsx. */
export function useTableTransfer(deps: TableTransferDeps) {
  const { activeRole, cart, activeKotIds, discardDraftIfAny, resetOrder, clearLastKot, loadTodayKots } = deps;
  const [transferCapability, setTransferCapability] = useState<TransferCapability>(TRANSFER_DISABLED);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  useEffect(() => {
    let alive = true;
    getTableTransferCapability().then((cap) => alive && setTransferCapability(cap));
    return () => {
      alive = false;
    };
  }, []);

  const canTransferTables =
    activeRole === "RESTAURANT" && transferCapability.enabled && transferCapability.can_transfer;

  const handleOpenTransfer = useCallback(async () => {
    // Unsent lines are never discarded: send or hold them first.
    if (cart.some((l) => !l.sentToKot)) {
      toast.error("Send or hold the unsent items before transferring tables");
      return;
    }
    // Fully-sent order: leave the screen only. Sent KOTs stay on the server
    // and can be reopened from the table / active orders. Unsent V2 drafts
    // go through the normal guarded discard (kept on failure).
    if (cart.length > 0 || activeKotIds.length > 0) {
      if (!(await discardDraftIfAny())) return;
      resetOrder();
      clearLastKot();
    }
    loadTodayKots();
    setTransferModalOpen(true);
  }, [cart, activeKotIds, loadTodayKots, discardDraftIfAny, resetOrder, clearLastKot]);

  return { canTransferTables, handleOpenTransfer, transferModalOpen, setTransferModalOpen };
}
