import { useCallback, useRef, useState } from "react";
import toast from "react-hot-toast";

import RefireModal from "../components/POS/rc/RefireModal";
import { getKotById, refireKotItem, undoKotRefire } from "../services/creations/kotMasterService";
import { getPosSettings } from "../services/creations/posSettingsService";
import { shouldAutoPrintKot, toKitchenMode } from "../utils/kitchenMode";
import { leftForBrowser } from "../utils/kitchenPrint";
import type { KotPrintData, KotPrintItem } from "../utils/kotPrint";
import { refireOnce, type KotRefire, type RefireRequest } from "../utils/kotRefire";

type Item = { id: number; product_name: string; qty: number | string; kitchen_id?: number | null; requires_kitchen?: boolean };
type Kot = KotPrintData & { id: number; kot_no?: string | null };
type PrintRefire = (kot: KotPrintData, item: KotPrintItem, refire: KotRefire, undone?: string) => void;

const errorText = (err: any): string => {
  const detail = err?.response?.data?.detail;
  if (typeof detail === "string" && detail) return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;
  return err?.message || "Refire failed";
};

const slipLine = (refire: KotRefire): KotPrintItem => ({
  product_name: refire.product_name, qty: refire.qty, unit: refire.unit, specification: refire.specification,
  kitchen_id: refire.kitchen_id,
});

/** The refire dialog and what follows it: one request per plate, and the paper slip where the kitchen has no screen. */
export function useRefire(printRefire: PrintRefire, onDone: () => void) {
  const [target, setTarget] = useState<{ kot: Kot; item: Item } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false); // a double click arrives before `busy` is on screen

  const tellPrinter = useCallback(async (kot: Kot, refire: KotRefire, undone?: string) => {
    if (refire.kitchen_id == null) return; // no kitchen ever prepares it
    if (leftForBrowser([refire], refire).length === 0) return; // the outlet's print PC prints it
    const mode = await getPosSettings().then((r) => toKitchenMode(r.data?.data?.kitchen_mode)).catch(() => null);
    if (mode === null) toast.error(`${undone === undefined ? "Refired" : "Undone"}, but no slip was printed. Please tell the kitchen.`);
    else if (shouldAutoPrintKot(mode)) printRefire(kot, slipLine(refire), refire, undone);
  }, [printRefire]);

  const openRefire = useCallback((kot: Kot, item: Item) => {
    setError(null);
    setTarget({ kot, item });
  }, []);

  /** From an order screen that knows only the ids: the KOT is read again, so the dialog shows what the server has. */
  const openRefireById = useCallback(async (kotId: number, itemId: number) => {
    try {
      const kot = (await getKotById(kotId)).data?.data;
      const item = kot?.items?.find((i: Item) => i.id === itemId);
      if (item) openRefire(kot, item);
      else toast.error("Dish not found on this KOT");
    } catch (err) {
      toast.error(errorText(err));
    }
  }, [openRefire]);

  const confirm = async (request: RefireRequest) => {
    if (!target || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const { kot, item } = target;
      const res = await refireOnce(localStorage, item.id, request, (body, timeout) => refireKotItem(kot.id, item.id, body, timeout, true));
      const refire = res.data?.data as KotRefire;
      toast.success(`${refire.refire_no}: ${refire.product_name} ${refire.kitchen_id == null ? "replaced" : "sent to the kitchen again"}`);
      setTarget(null);
      onDone();
      await tellPrinter(kot, refire);
    } catch (err) {
      setError(errorText(err));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const undoRefire = useCallback(async (kot: Kot, refire: KotRefire, reason: string): Promise<boolean> => {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    try {
      const undone = (await undoKotRefire(kot.id, refire.id, reason, true)).data?.data as KotRefire | undefined;
      toast.success(`${refire.refire_no} undone. Stock and cost are back.`);
      onDone();
      await tellPrinter(kot, { ...refire, direct_print_kitchen_ids: undone?.direct_print_kitchen_ids }, reason);
      return true;
    } catch (err) {
      toast.error(errorText(err));
      onDone(); // the kitchen may have finished it first
      return false;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }, [onDone, tellPrinter]);

  const dialog = target && (
    <RefireModal
      kotNo={target.kot.kot_no || "KOT"}
      dishName={target.item.product_name}
      maxQty={Number(target.item.qty) || 1}
      toKitchen={target.item.kitchen_id != null && target.item.requires_kitchen !== false}
      busy={busy}
      error={error}
      onConfirm={confirm}
      onClose={() => setTarget(null)}
    />
  );
  return { dialog, openRefire, openRefireById, undoRefire, busy };
}
